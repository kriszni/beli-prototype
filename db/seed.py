"""
Schema + deterministic seed data for the Beli prototype's SQLite database.

Nothing here is real user data. Restaurants come from db/restaurants.json; every
rating, slider vote, note and feed post is generated with a fixed random seed so a
reset always gives the same starting point.

Design notes
  * `ratings` is the single source of truth: one row per (user, restaurant) with the
    sentiment bucket, the position inside that user's bucket list, and the user's
    five slider votes. Scores and each restaurant's crowd profile are DERIVED from
    these rows (in js/ranking.js); they are never stored.
  * `restaurants.base_*` is an editorial prior for the profile (what the place is
    "supposed" to be). The crowd profile blends it with all users' votes.
  * The signed-in user starts with only a handful of ratings.
"""
import json
import os
import random
import re
import sqlite3
import time

HERE = os.path.dirname(os.path.abspath(__file__))
DIMS = ["formality", "price", "vibe", "sharing", "adventure"]

SCHEMA = """
CREATE TABLE users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, handle TEXT NOT NULL,
  is_me INTEGER NOT NULL DEFAULT 0, is_friend INTEGER NOT NULL DEFAULT 0,
  match_pct INTEGER
);
CREATE TABLE restaurants (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
  categories TEXT NOT NULL, cuisine TEXT NOT NULL, keywords TEXT NOT NULL, neighborhood TEXT,
  address TEXT, lat REAL, lng REAL, price INTEGER, base_score REAL,
  rec_count INTEGER, tags TEXT, open_now INTEGER, closes_at TEXT, image TEXT,
  base_formality REAL, base_price REAL, base_vibe REAL, base_sharing REAL, base_adventure REAL
);
CREATE TABLE ratings (
  user_id INTEGER NOT NULL REFERENCES users(id),
  restaurant_id INTEGER NOT NULL REFERENCES restaurants(id),
  bucket TEXT NOT NULL CHECK (bucket IN ('liked','fine','disliked')),
  position INTEGER NOT NULL,
  formality REAL NOT NULL, price REAL NOT NULL, vibe REAL NOT NULL,
  sharing REAL NOT NULL, adventure REAL NOT NULL,
  note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, restaurant_id)
);
CREATE INDEX ratings_by_restaurant ON ratings(restaurant_id);
CREATE TABLE feed_posts (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, restaurant_id INTEGER NOT NULL,
  label TEXT NOT NULL, text TEXT NOT NULL, with_text TEXT NOT NULL DEFAULT '',
  minutes_ago INTEGER NOT NULL, likes INTEGER NOT NULL
);
CREATE TABLE photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id),
  restaurant_id INTEGER REFERENCES restaurants(id), mime TEXT NOT NULL, data BLOB NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX photos_by_restaurant ON photos(restaurant_id);
CREATE TABLE featured_lists (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, restaurant_ids TEXT NOT NULL
);
"""

ME = {"id": 1, "name": "Kris", "handle": "@krisn"}
FRIENDS = [
    ("Maya", "@mayaeats", 91), ("Jordan", "@jordanjams", 84), ("Priya", "@priyaplates", 88),
    ("Sam", "@samsavors", 76), ("Ken", "@kenkitchens", 80), ("Ella", "@ellaeats", 93),
    ("Nora", "@noranoms", 71), ("Diego", "@diegodines", 85), ("Theo", "@theotastes", 79),
]
COMMUNITY = [
    ("Alex Rivera", "@alexr_eats"), ("Jamie Chen", "@jamiechews"), ("Morgan Blake", "@morganbites"),
    ("Taylor Nguyen", "@ttastes"), ("Casey Wolf", "@caseyeatschi"), ("Riley Osei", "@rileyroams"),
    ("Sydney Marsh", "@sydcravings"), ("Devon Park", "@devondines"), ("Harper Lin", "@harpereats312"),
    ("Quinn Ahmadi", "@quinnnoms"), ("Avery Stone", "@averyate"), ("Rowan Diaz", "@rowandines"),
]
# Community comments are chosen to match the sentiment the rating ended up in, so a 1.7 never
# says "one of my new go-tos".
COMMUNITY_NOTES = {
    "liked": [
        "Solid pick, would come back with a group.", "Great value for the price, no complaints.",
        "One of my new go-tos in the area.", "Loved the vibe, will be back for a special occasion.",
        "Exactly what I wanted, hit the spot.", "Perfect for a weeknight, easy to get a table.",
        "Better than I expected going in.", "Friendly service and the food came out fast.",
    ],
    "fine": [
        "Good but not life-changing, worth one visit.", "A little overhyped but still enjoyed it.",
        "Service was slow but the food made up for it.", "Solid, but there are better options nearby.",
        "Fine for a quick bite, nothing special.", "Portions were smaller than I expected for the price.",
    ],
    "disliked": [
        "Long wait and the food didn't live up to it.", "Overpriced for what it was, I won't be back.",
        "Service was slow and our order came out wrong.", "Underwhelming, there are better places nearby.",
        "Too loud and the food was just okay.",
    ],
}
DISHES = {
    1: "seasonal pasta", 3: "tonkotsu ramen", 4: "sausage deep dish", 6: "margherita pizza",
    11: "oat milk latte", 16: "patatas bravas", 17: "double cheeseburger", 19: "sourdough loaf",
    22: "carnitas tacos", 26: "cacio e pepe", 27: "cookie flight", 28: "mole negro",
    31: "goat empanadas", 32: "the Au Cheval burger", 33: "tasting menu", 41: "mala broth", 44: "galbi",
}
FEATURED = [
    ("Evanston Date Night Spots", [1, 6, 28, 26, 16]),
    ("Best Late Night Eats", [32, 36, 35, 15, 29]),
    ("Chicago Pizza Showdown", [4, 34, 6, 24]),
    ("Coffee Shops to Study At", [11, 12, 13, 14, 25]),
    ("Hot Pot & Grill It Yourself", [41, 42, 43, 44, 45]),
    ("Sweet Tooth Tour", [27, 19, 20, 49, 50, 52]),
    ("Cocktails & Pints", [29, 54, 53, 55, 56]),
    ("Tea & Boba Run", [47, 48, 13]),
]

COUNTER_IDS = {17, 23, 24, 30, 35, 37, 46}   # order at a counter
CHAIN_IDS = {12, 24, 35, 46}


def clamp(x, lo=0.0, hi=1.0):
    return max(lo, min(hi, x))


# Searchable keywords per kind of place. A place gets every keyword whose pattern matches
# its cuisine / tags / name, so "Cuisine" chips mean something for restaurants, and
# become drink or treat words for bars and cafes.
KEYWORD_RULES = {
    "restaurant": [
        ("Pizza", r"pizza"), ("Italian", r"italian"), ("Burgers", r"burger|hot dog"), ("Mexican", r"mexican"),
        ("Asian", r"japanese|ramen|chinese|poke|hawaiian|asian|korean|kbbq|yakiniku|shabu|hot pot"),
        ("Hot pot & grill", r"hot pot|shabu|yakiniku|korean|kbbq"),
        ("Mediterranean", r"greek|mediterranean|afghan|spanish|halal"),
        ("Seafood", r"seafood"), ("BBQ", r"bbq"), ("Breakfast", r"breakfast|brunch"),
        ("Small plates", r"small plates|tapas"),
        ("Fine dining", r"fine dining|tasting|special occasion"),
        ("American", r"american|chicago classic|iconic"),
    ],
    "bar": [
        ("Cocktails", r"cocktail|speakeasy"), ("Beer", r"brewery|taproom|beer"), ("Wine", r"wine"),
        ("Sports bar", r"sports bar"), ("Gastropub", r"gastropub"), ("Dive bar", r"dive"),
        ("Late night", r"late night|speakeasy|dive"),
    ],
    "cafe": [
        ("Coffee", r"coffee|espresso"), ("Tea", r"\btea\b|matcha|boba"), ("Matcha", r"matcha"), ("Boba", r"boba"),
        ("Pastries", r"pastr|croissant|bakery|bread"), ("Donuts", r"donut"), ("Cookies", r"cookie"),
        ("Ice cream", r"ice cream"), ("Cakes & desserts", r"cake|dessert"),
        ("Study spot", r"study|wifi"), ("Wine", r"wine"),
    ],
}


# Places that are genuinely more than one thing. `category` stays the primary one (it decides
# the slider wording); `categories` lists every type the place shows up under in search and
# every type whose neighbours it can be compared with.
EXTRA_CATEGORIES = {
    1: ["bar"],          # Found Kitchen & Social House: dinner and drinks
    7: ["restaurant"],   # Smylie Brothers brewery with a full menu
    8: ["restaurant"],   # Peckish Pig gastropub
    10: ["cafe"],        # Curt's Cafe: diner that is also a coffee-and-pie stop
    14: ["bar"],         # Symmetry Coffee & Wine
    15: ["restaurant"],  # Bat 17 sports bar
    16: ["bar"],         # Tapas Barcelona (sangria, vermouth)
    19: ["restaurant"],  # Hewn Bakery serves brunch
    25: ["bar"],         # Found Study: coffee by day, wine by night
    30: ["cafe"],        # Zao Asian Cafe
    38: ["bar"],         # The Purple Pig (wine list)
    39: ["cafe"],        # Lou Mitchell's: breakfast + coffee counter
    52: ["bar"],         # Moonlit Dessert Lounge
    56: ["cafe"],        # Vine & Vinyl: wine bar + coffee in the daytime
}


def categories_for(r):
    return [r["category"]] + [c for c in EXTRA_CATEGORIES.get(r["id"], []) if c != r["category"]]


def keywords_for(r):
    t = " ".join(r["cuisine"] + r["tags"] + [r["name"]]).lower()
    kws = []
    for cat in categories_for(r):
        for k, pat in KEYWORD_RULES[cat]:
            if re.search(pat, t) and k not in kws:
                kws.append(k)
    return kws or ["American" if r["category"] == "restaurant" else "Other"]


def base_profile(r):
    """Editorial prior for the five slider dimensions, 0..1.

    The five keys are the same for every kind of place, but what they mean depends on the
    category (see DIMS_BY_CATEGORY in js/ranking.js):
      restaurant  formality, price, atmosphere, dining style (shared), menu (adventurous)
      bar         setting (dive..upscale), price, atmosphere, crowd size, drinks (classic..craft)
      cafe        setting (grab & go..sit & stay), price, atmosphere, sweetness, menu (classic..specialty)
    """
    cat, price = r["category"], r["price"]
    t = " ".join(r["cuisine"] + r["tags"] + [r["name"]]).lower()
    jitter = random.Random(r["id"] * 7919)

    if cat == "cafe":
        # Setting: counter / grab & go -> sit & stay
        f = {1: 0.18, 2: 0.5, 3: 0.82, 4: 0.9}[price]
        if re.search(r"study|tea house|wine", t): f = max(f, 0.62)
        if re.search(r"donut|ice cream|boba|cookies", t): f = min(f, 0.2)
        p = {1: 0.1, 2: 0.38, 3: 0.67, 4: 0.9}[price]
        v = 0.2 if "study" in t else 0.35
        if re.search(r"boba|group friendly|late night", t): v = 0.7
        if re.search(r"date night|tea house", t): v = min(v, 0.3)
        # Sweetness: coffee 0.12 .. dessert 0.9
        s = 0.12
        if re.search(r"tea|matcha", t): s = 0.3
        if re.search(r"boba", t): s = 0.55
        if re.search(r"bakery|pastr|bread|croissant", t): s = 0.5
        if re.search(r"donut|cookie|ice cream|cake|dessert", t): s = 0.88
        # Menu: classics .. specialty
        a = 0.28
        if re.search(r"specialty|matcha|boba|espresso|french|croissant", t): a = 0.6
        if re.search(r"cake|date night|dessert lounge|lounge", t): a = 0.72
        vec = [f, p, v, s, a]
    elif cat == "bar":
        # Setting: dive .. upscale lounge
        f = {1: 0.12, 2: 0.38, 3: 0.72, 4: 0.9}[price]
        if re.search(r"speakeasy|craft|wine", t): f = max(f, 0.74)
        if re.search(r"dive", t): f = min(f, 0.14)
        p = {1: 0.12, 2: 0.38, 3: 0.67, 4: 0.92}[price]
        v = 0.7
        if re.search(r"cozy|speakeasy|wine bar|date night|cocktail", t): v = 0.34
        if re.search(r"sports bar|group friendly|brewery|taproom|dive", t): v = 0.82
        # Crowd size: date-sized .. big groups
        s = 0.3
        if re.search(r"group friendly|sports bar|brewery|taproom", t): s = 0.8
        if re.search(r"dive", t): s = 0.55
        # Drinks: classic pours .. craft cocktails
        a = 0.2
        if re.search(r"brewery|taproom|beer", t): a = 0.52
        if re.search(r"gastropub", t): a = 0.4
        if re.search(r"wine", t): a = 0.58
        if re.search(r"cocktail|speakeasy|craft", t): a = 0.84
        vec = [f, p, v, s, a]
    else:
        f = {1: 0.28, 2: 0.46, 3: 0.66, 4: 0.88}[price]
        if r["id"] in COUNTER_IDS: f = min(f, 0.18)
        if r["id"] in CHAIN_IDS: f = min(f, 0.12)
        if re.search(r"fine dining|tasting|special occasion", t): f = max(f, 0.95)
        if "date night" in t: f += 0.05
        if "quick bite" in t: f -= 0.08

        p = {1: 0.08, 2: 0.38, 3: 0.67, 4: 0.95}[price]

        v = 0.45
        if re.search(r"fine dining|tasting|date night|cozy|special occasion", t): v = min(v, 0.26)
        if re.search(r"group friendly|trendy|iconic|metal bar", t): v += 0.2

        s = 0.22
        if re.search(r"small plates|tapas", t): s = 0.72
        if re.search(r"hot pot|shabu|yakiniku|korean|kbbq", t): s = 0.9
        if re.search(r"deep dish|pizza|group friendly", t): s = max(s, 0.5)
        if re.search(r"fine dining|tasting", t): s = 0.12

        a = 0.35
        if re.search(r"burger|hot dog|breakfast|american|pizza|bbq", t): a = 0.2
        if re.search(r"italian|mexican|ramen|poke|mediterranean", t): a = 0.42
        if re.search(r"afghan|korean|hot pot|shabu|yakiniku|spanish|greek|unique|halal", t): a = 0.62
        if re.search(r"fine dining|tasting|seafood|french|mole|small plates", t): a = max(a, 0.78)
        vec = [f, p, v, s, a]

    return [round(clamp(x + jitter.uniform(-0.04, 0.04)), 3) for x in vec]


def noisy(base, rng, sigma=0.07):
    return [round(clamp(b + rng.gauss(0, sigma)), 3) for b in base]


def bucket_for(score):
    return "liked" if score >= 7.3 else "fine" if score >= 6.3 else "disliked"


def connect(path):
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def reset(path):
    """Drop everything and rebuild the seeded database."""
    if os.path.exists(path):
        os.remove(path)
    conn = connect(path)
    conn.executescript(SCHEMA)
    rng = random.Random(2024)
    now = int(time.time())

    with open(os.path.join(HERE, "restaurants.json")) as fh:
        restaurants = json.load(fh)
    by_id = {r["id"]: r for r in restaurants}
    base = {}
    for r in restaurants:
        base[r["id"]] = base_profile(r)
        conn.execute(
            "INSERT INTO restaurants VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (r["id"], r["name"], r["category"], json.dumps(categories_for(r)), json.dumps(r["cuisine"]), json.dumps(keywords_for(r)), r["neighborhood"],
             r["address"], r["lat"], r["lng"], r["price"], r["score"], r["recCount"], json.dumps(r["tags"]),
             int(r["openNow"]), r["closesAt"], r["image"], *base[r["id"]]),
        )

    # ---- users ----
    conn.execute("INSERT INTO users VALUES (?,?,?,1,0,NULL)", (ME["id"], ME["name"], ME["handle"]))
    friend_ids = {}
    for i, (name, handle, match) in enumerate(FRIENDS):
        uid = 2 + i
        friend_ids[name] = uid
        conn.execute("INSERT INTO users VALUES (?,?,?,0,1,?)", (uid, name, handle, match))
    community_ids = []
    for i, (name, handle) in enumerate(COMMUNITY):
        uid = 11 + i
        community_ids.append(uid)
        conn.execute("INSERT INTO users VALUES (?,?,?,0,0,NULL)", (uid, name, handle))

    # ---- ratings ----
    pending = {}   # user_id -> {restaurant_id: dict(score, note, created)}

    def add(uid, rid, note="", minutes_ago=None, liked=False, auto_note=False):
        s = by_id[rid]["score"] + rng.gauss(0, 0.5)
        if liked:
            s = max(s, 7.4)   # a friend who left a recommendation note liked the place
        created = now - 60 * (minutes_ago if minutes_ago is not None else rng.randint(60, 60 * 24 * 40))
        pending.setdefault(uid, {})[rid] = {"s": s, "note": note, "created": created, "auto": auto_note}

    # Friends: the places they already recommended (with their notes), plus a few more.
    for r in restaurants:
        for rec in r["friendRecs"]:
            add(friend_ids[rec["name"]], r["id"], rec["note"], liked=True)
    for name, uid in friend_ids.items():
        have = set(pending.get(uid, {}))
        extras = [r["id"] for r in restaurants if r["id"] not in have]
        rng.shuffle(extras)
        for rid in extras[: max(0, 8 - len(have))]:
            add(uid, rid)

    # Community: every restaurant gets at least three raters, and a few get more.
    for r in restaurants:
        for uid in rng.sample(community_ids, 3 + (1 if rng.random() < 0.3 else 0)):
            add(uid, r["id"], auto_note=True)

    # Me: only a handful, with one similar pair (Found + Union) so comparisons show up early.
    pending[ME["id"]] = {}
    mine = {"liked": [1, 6, 17, 11], "fine": [24]}
    order_me = []
    for bucket, ids in mine.items():
        for pos, rid in enumerate(ids):
            conn.execute(
                "INSERT INTO ratings VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (ME["id"], rid, bucket, pos, *noisy(base[rid], rng, 0.03), "", now - 86400 * (10 + 3 * len(order_me))),
            )
            order_me.append(rid)

    for uid, items in pending.items():
        if uid == ME["id"]:
            continue
        groups = {}
        for rid, it in items.items():
            groups.setdefault(bucket_for(it["s"]), []).append((rid, it))
        for bucket, lst in groups.items():
            lst.sort(key=lambda x: -x[1]["s"])
            for pos, (rid, it) in enumerate(lst):
                if it["auto"]:
                    it["note"] = rng.choice(COMMUNITY_NOTES[bucket])
                conn.execute(
                    "INSERT INTO ratings VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                    (uid, rid, bucket, pos, *noisy(base[rid], rng), it["note"], it["created"]),
                )

    # ---- feed: the friends' newest rankings, in the style of Beli's "Your Feed" ----
    friend_by_id = {v: k for k, v in friend_ids.items()}
    rows = conn.execute(
        "SELECT user_id, restaurant_id, note FROM ratings WHERE user_id BETWEEN 2 AND 10 AND bucket = 'liked'"
    ).fetchall()
    candidates = [r for r in rows if r["note"] or r["restaurant_id"] in DISHES]
    rng.shuffle(candidates)
    minutes = [2, 9, 35, 82, 190, 420, 1000, 1700]
    withs = ["", "with Jordan, Me", "", "", "with Maya, Me", "", "", ""]
    for i, row in enumerate(candidates[: len(minutes)]):
        has_note = bool(row["note"])
        who = friend_by_id[row["user_id"]]
        w = withs[i]
        if w and w.startswith("with " + who):
            w = "with Priya, Me"
        conn.execute(
            "INSERT INTO feed_posts (user_id, restaurant_id, label, text, with_text, minutes_ago, likes) VALUES (?,?,?,?,?,?,?)",
            (row["user_id"], row["restaurant_id"], "Notes" if has_note else "Favorite Dishes",
             row["note"] if has_note else DISHES[row["restaurant_id"]], w, minutes[i], rng.randint(1, 14)),
        )

    for i, (title, ids) in enumerate(FEATURED):
        conn.execute("INSERT INTO featured_lists VALUES (?,?,?)", (i + 1, title, json.dumps(ids)))

    conn.commit()
    conn.close()


if __name__ == "__main__":
    out = os.path.join(HERE, "beli.db")
    reset(out)
    print("seeded", out)
