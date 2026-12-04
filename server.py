#!/usr/bin/env python3
"""
Tiny local server for the Beli prototype: static files + a JSON API over SQLite.

    python3 server.py            # http://localhost:8765
    python3 server.py --reset    # rebuild the database from the seed first
    python3 server.py --port 9000

Python standard library only, nothing to install. The database lives in
db/beli.db and is created from db/seed.py on first run.

The database stores raw facts (who rated what, in which order, with which slider
votes). Scores and each restaurant's crowd profile are derived from those rows in
js/ranking.js, so there is one implementation of the maths and it can be unit-tested.

API (all JSON)
    GET    /api/bootstrap            everything the app needs on load
    PUT    /api/rating               rate / re-rate a place (sentiment, slider votes, list order)
    DELETE /api/rating/<restaurantId>
    PUT    /api/order                reorder one sentiment list
    POST   /api/photo                upload one photo (resized data URL), optionally tied to a place
    POST   /api/photos/attach        tie already-uploaded photos to a place
    GET    /api/photo/<id>           the image bytes
    DELETE /api/photo/<id>           remove a photo (also after the rating was confirmed)
    POST   /api/reset                restore the seed data
"""
import argparse
import base64
import json
import os
import re
import sqlite3
import sys
import time
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ROOT, "db"))
import seed  # noqa: E402

DB_PATH = os.environ.get("BELI_DB") or os.path.join(ROOT, "db", "beli.db")
ME = 1
BUCKETS = ("liked", "fine", "disliked")
DIMS = seed.DIMS


# ---------------------------------------------------------------- database helpers
def db():
    return seed.connect(DB_PATH)


def bootstrap():
    conn = db()
    try:
        restaurants = []
        for r in conn.execute("SELECT * FROM restaurants ORDER BY id"):
            restaurants.append({
                "id": r["id"], "name": r["name"], "category": r["category"], "categories": json.loads(r["categories"]),
                "cuisine": json.loads(r["cuisine"]), "keywords": json.loads(r["keywords"]),
                "neighborhood": r["neighborhood"], "address": r["address"], "lat": r["lat"], "lng": r["lng"],
                "price": r["price"], "baseScore": r["base_score"], "recCount": r["rec_count"],
                "tags": json.loads(r["tags"]), "openNow": bool(r["open_now"]), "closesAt": r["closes_at"],
                "image": r["image"], "base": {d: r["base_" + d] for d in DIMS},
            })
        users = [
            {"id": u["id"], "name": u["name"], "handle": u["handle"], "isMe": bool(u["is_me"]),
             "isFriend": bool(u["is_friend"]), "matchPct": u["match_pct"]}
            for u in conn.execute("SELECT * FROM users ORDER BY id")
        ]
        ratings = [
            {"userId": x["user_id"], "restaurantId": x["restaurant_id"], "bucket": x["bucket"],
             "position": x["position"], "vec": {d: x[d] for d in DIMS}, "note": x["note"],
             "createdAt": x["created_at"]}
            for x in conn.execute("SELECT * FROM ratings ORDER BY user_id, bucket, position")
        ]
        feed = [
            {"id": p["id"], "userId": p["user_id"], "restaurantId": p["restaurant_id"], "label": p["label"],
             "text": p["text"], "withText": p["with_text"], "minutesAgo": p["minutes_ago"], "likes": p["likes"]}
            for p in conn.execute("SELECT * FROM feed_posts ORDER BY minutes_ago")
        ]
        photos = [
            {"id": p["id"], "restaurantId": p["restaurant_id"], "createdAt": p["created_at"],
             "url": f"/api/photo/{p['id']}"}
            for p in conn.execute("SELECT id, restaurant_id, created_at FROM photos WHERE user_id = ? ORDER BY id", (ME,))
        ]
        featured = [
            {"id": f["id"], "title": f["title"], "restaurantIds": json.loads(f["restaurant_ids"])}
            for f in conn.execute("SELECT * FROM featured_lists ORDER BY id")
        ]
        return {"meId": ME, "users": users, "restaurants": restaurants, "ratings": ratings,
                "feedPosts": feed, "featuredLists": featured, "photos": photos}
    finally:
        conn.close()


def set_order(conn, bucket, order):
    for pos, rid in enumerate(order):
        conn.execute(
            "UPDATE ratings SET position = ? WHERE user_id = ? AND restaurant_id = ? AND bucket = ?",
            (pos, ME, rid, bucket),
        )


def compact(conn, bucket):
    ids = [r["restaurant_id"] for r in conn.execute(
        "SELECT restaurant_id FROM ratings WHERE user_id = ? AND bucket = ? ORDER BY position", (ME, bucket))]
    set_order(conn, bucket, ids)


def put_rating(body):
    rid = int(body["restaurantId"])
    bucket = body["bucket"]
    if bucket not in BUCKETS:
        raise ValueError("bad bucket")
    vec = {d: max(0.0, min(1.0, float(body["vec"][d]))) for d in DIMS}
    order = [int(x) for x in body["order"]]
    if rid not in order:
        raise ValueError("order must include the rated place")
    conn = db()
    try:
        if not conn.execute("SELECT 1 FROM restaurants WHERE id = ?", (rid,)).fetchone():
            raise ValueError("unknown restaurant")
        old = conn.execute("SELECT bucket FROM ratings WHERE user_id = ? AND restaurant_id = ?", (ME, rid)).fetchone()
        conn.execute(
            """INSERT INTO ratings (user_id, restaurant_id, bucket, position, formality, price, vibe, sharing, adventure, note, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?)
               ON CONFLICT(user_id, restaurant_id) DO UPDATE SET
                 bucket=excluded.bucket, position=excluded.position, formality=excluded.formality,
                 price=excluded.price, vibe=excluded.vibe, sharing=excluded.sharing,
                 adventure=excluded.adventure, created_at=excluded.created_at""",
            (ME, rid, bucket, order.index(rid), *[vec[d] for d in DIMS], body.get("note", ""), int(time.time())),
        )
        set_order(conn, bucket, order)
        if old and old["bucket"] != bucket:
            compact(conn, old["bucket"])
        conn.commit()
    finally:
        conn.close()


def delete_rating(rid):
    conn = db()
    try:
        old = conn.execute("SELECT bucket FROM ratings WHERE user_id = ? AND restaurant_id = ?", (ME, rid)).fetchone()
        if old:
            conn.execute("DELETE FROM ratings WHERE user_id = ? AND restaurant_id = ?", (ME, rid))
            compact(conn, old["bucket"])
            conn.commit()
    finally:
        conn.close()


MAX_PHOTO_BYTES = 4 * 1024 * 1024


def add_photo(body):
    """Store one photo (a data: URL the browser already resized) for the signed-in user.

    restaurantId may be null: photos picked first and matched to a place afterwards.
    """
    m = re.fullmatch(r"data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)", body.get("dataUrl", ""))
    if not m:
        raise ValueError("expected a base64 jpeg/png/webp data URL")
    raw = base64.b64decode(m.group(2))
    if len(raw) > MAX_PHOTO_BYTES:
        raise ValueError("photo too large")
    rid = body.get("restaurantId")
    conn = db()
    try:
        if rid is not None and not conn.execute("SELECT 1 FROM restaurants WHERE id = ?", (int(rid),)).fetchone():
            raise ValueError("unknown restaurant")
        cur = conn.execute(
            "INSERT INTO photos (user_id, restaurant_id, mime, data, created_at) VALUES (?,?,?,?,?)",
            (ME, None if rid is None else int(rid), m.group(1), raw, int(time.time())),
        )
        conn.commit()
        return {"id": cur.lastrowid, "url": f"/api/photo/{cur.lastrowid}", "restaurantId": rid}
    finally:
        conn.close()


def attach_photos(body):
    """Move already-uploaded photos onto a restaurant (the "photos first, then pick the place" flow)."""
    rid = int(body["restaurantId"])
    ids = [int(x) for x in body["photoIds"]]
    conn = db()
    try:
        if not conn.execute("SELECT 1 FROM restaurants WHERE id = ?", (rid,)).fetchone():
            raise ValueError("unknown restaurant")
        for pid in ids:
            conn.execute("UPDATE photos SET restaurant_id = ? WHERE id = ? AND user_id = ?", (rid, pid, ME))
        conn.commit()
    finally:
        conn.close()


def delete_photo(pid):
    conn = db()
    try:
        conn.execute("DELETE FROM photos WHERE id = ? AND user_id = ?", (pid, ME))
        conn.commit()
    finally:
        conn.close()


def put_order(body):
    bucket = body["bucket"]
    if bucket not in BUCKETS:
        raise ValueError("bad bucket")
    conn = db()
    try:
        set_order(conn, bucket, [int(x) for x in body["order"]])
        compact(conn, bucket)
        conn.commit()
    finally:
        conn.close()


# ---------------------------------------------------------------- HTTP
class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        # Always serve fresh files so edits show up without cache-busting.
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        if "/api/" in (args[0] if args else ""):
            sys.stderr.write("%s %s\n" % (self.address_string(), fmt % args))

    def _json(self, payload, status=HTTPStatus.OK):
        data = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")

    def _api(self, fn):
        try:
            self._json(fn() or {"ok": True})
        except (ValueError, KeyError, TypeError, sqlite3.Error) as e:
            self._json({"error": str(e)}, HTTPStatus.BAD_REQUEST)

    def _photo(self, pid):
        conn = db()
        try:
            row = conn.execute("SELECT mime, data FROM photos WHERE id = ?", (pid,)).fetchone()
        finally:
            conn.close()
        if not row:
            return self.send_error(HTTPStatus.NOT_FOUND)
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", row["mime"])
        self.send_header("Content-Length", str(len(row["data"])))
        self.end_headers()
        self.wfile.write(row["data"])

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/bootstrap":
            return self._api(bootstrap)
        m = re.fullmatch(r"/api/photo/(\d+)", path)
        if m:
            return self._photo(int(m.group(1)))
        # Keep the database and server code out of the static file space.
        if path.startswith("/db/") or path in ("/server.py",) or path.startswith("/.git"):
            return self.send_error(HTTPStatus.NOT_FOUND)
        return super().do_GET()

    def do_PUT(self):
        path = self.path.split("?")[0]
        if path == "/api/rating":
            return self._api(lambda: put_rating(self._body()))
        if path == "/api/order":
            return self._api(lambda: put_order(self._body()))
        self.send_error(HTTPStatus.NOT_FOUND)

    def do_DELETE(self):
        path = self.path.split("?")[0]
        m = re.fullmatch(r"/api/rating/(\d+)", path)
        if m:
            return self._api(lambda: delete_rating(int(m.group(1))))
        m = re.fullmatch(r"/api/photo/(\d+)", path)
        if m:
            return self._api(lambda: delete_photo(int(m.group(1))))
        self.send_error(HTTPStatus.NOT_FOUND)

    def do_POST(self):
        path = self.path.split("?")[0]
        if path == "/api/reset":
            return self._api(lambda: seed.reset(DB_PATH))
        if path == "/api/photo":
            return self._api(lambda: add_photo(self._body()))
        if path == "/api/photos/attach":
            return self._api(lambda: attach_photos(self._body()))
        self.send_error(HTTPStatus.NOT_FOUND)


def schema_current():
    """False when an older database file is missing tables/columns this version needs."""
    try:
        conn = db()
        try:
            cols = [c["name"] for c in conn.execute("PRAGMA table_info(restaurants)")]
            tables = {t["name"] for t in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            return "categories" in cols and "photos" in tables
        finally:
            conn.close()
    except sqlite3.Error:
        return False


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--reset", action="store_true", help="rebuild the database from the seed")
    args = ap.parse_args()
    if args.reset or not os.path.exists(DB_PATH) or not schema_current():
        seed.reset(DB_PATH)
        print("Seeded", os.path.relpath(DB_PATH, ROOT))
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"Beli prototype running at http://localhost:{args.port}  (Ctrl+C to stop)")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nbye")


if __name__ == "__main__":
    main()
