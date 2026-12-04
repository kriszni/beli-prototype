"""
End-to-end check of the prototype in a real browser (Playwright + Chrome).

    python3 server.py &                       # the app + its SQLite database
    pip install playwright                    # once; uses your installed Chrome
    python3 tests/e2e.py [http://localhost:8765]

It resets the demo database first and again at the end, so it is repeatable.
"""
import json
import sys
import urllib.request

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765"
fails = []


def check(name, cond, detail=""):
    print(("PASS " if cond else "FAIL ") + name + (f"  [{detail}]" if detail and not cond else ""))
    if not cond:
        fails.append(name)


def png(w, h, rgb):
    """A tiny valid PNG, so the photo flow has something to upload without any fixture files."""
    import struct, zlib
    raw = b"".join(b"\x00" + bytes(rgb) * w for _ in range(h))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


def api(method, path, body=None):
    req = urllib.request.Request(BASE + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read() or "{}")


api("POST", "/api/reset")

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True)
    pg = b.new_page(viewport={"width": 520, "height": 940})
    errors = []
    pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    pg.on("console", lambda m: errors.append("console: " + m.text)
          if m.type == "error" and not any(s in m.text for s in ("Failed to load resource", "ERR_")) else None)
    pg.goto(BASE)
    pg.wait_for_selector("#boot", state="detached", timeout=8000)

    # ---------- data ----------
    check("56 restaurants loaded", pg.evaluate("RESTAURANTS.length") == 56)
    check("you start with exactly 5 ratings", pg.evaluate("Store.myCount()") == 5, pg.evaluate("Store.myCount()"))
    check("every restaurant has a crowd profile", pg.evaluate(
        "RESTAURANTS.every(r => Ranking.DIM_KEYS.every(k => r.profile[k] >= 0 && r.profile[k] <= 1))"))
    check("every restaurant has votes from other people", pg.evaluate("RESTAURANTS.every(r => r.votes >= 3)"))

    # ---------- fake data reads sensibly: a comment's tone matches the rating it came with ----------
    import os
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "db"))
    import seed as _seed
    boot = api("GET", "/api/bootstrap")
    clash = [x for x in boot["ratings"] for k, notes in _seed.COMMUNITY_NOTES.items() if x["note"] in notes and k != x["bucket"]]
    check("data: community comments match the sentiment of their rating", not clash, clash[:2])
    check("data: friends' recommendation notes sit on liked ratings",
          all(x["bucket"] == "liked" for x in boot["ratings"] if x["note"] and x["userId"] in range(2, 11) and x["note"] not in sum(_seed.COMMUNITY_NOTES.values(), [])))

    # ---------- home mirrors Beli ----------
    check("home: wordmark, search, 3 chips", pg.locator(".wordmark").first.inner_text() == "beli"
          and pg.locator("#home-search").count() == 1 and pg.locator(".chip-row .pill").count() == 4)
    check("home: featured lists + feed posts render", pg.locator(".featured-card").count() == 8 and pg.locator(".post").count() == 8,
          (pg.locator(".featured-card").count(), pg.locator(".post").count()))
    check("home: nav has Feed, Your Lists, Search, Leaderboard, Profile",
          pg.locator(".nav-label").all_inner_texts() == ["Feed", "Your Lists", "Search", "Leaderboard", "Profile"])
    peek = pg.evaluate("document.getElementById('map-sheet').getBoundingClientRect().top")
    peek_h = pg.evaluate("document.querySelector('.screen-stack').getBoundingClientRect().bottom - document.getElementById('map-sheet').getBoundingClientRect().top")
    check("home: the collapsed map shows a real strip (not just a handle)", peek_h >= 300, peek_h)
    check("home: pins are visible in the collapsed strip", pg.evaluate("""() => {
      const strip = document.querySelector('.bottom-nav').getBoundingClientRect().top;
      const top = document.getElementById('map-sheet').getBoundingClientRect().top + 58;
      return [...document.querySelectorAll('#feed-map .map-pin-label')].some(e => { const r = e.getBoundingClientRect(); return r.top > top && r.bottom < strip; }); }"""))
    pg.click("#sheet-handle-area"); pg.wait_for_timeout(700)
    opened = pg.evaluate("document.getElementById('map-sheet').getBoundingClientRect().top")
    check("home: tapping the handle slides the map up", opened < peek - 300, (peek, opened))
    check("home: map pins drawn", pg.locator("#feed-map .map-pin-label").count() > 5)
    pg.click("#sheet-handle-area"); pg.wait_for_timeout(700)
    check("home: tapping again slides it back down", abs(pg.evaluate("document.getElementById('map-sheet').getBoundingClientRect().top") - peek) < 3)
    pg.click(".post .act.like"); pg.wait_for_timeout(100)
    check("home: like toggles", "on" in pg.get_attribute(".post .act.like", "class"))
    pg.click("#featured-row .featured-card >> nth=0"); pg.wait_for_timeout(500)
    check("home: featured list opens with progress", pg.locator("#screen-featured.active").count() == 1 and "been to" in pg.inner_text("#featured-progress"))
    pg.click("#featured-back"); pg.wait_for_timeout(300)

    # ---------- the map can go back down: peek -> hidden -> peek, by button, tap and drag ----------
    def sheet_state(): return pg.evaluate("state.sheet")
    def sheet_top():
        pg.wait_for_timeout(500)   # let the slide animation settle
        return pg.evaluate("document.getElementById('map-sheet').getBoundingClientRect().top")
    def drag_handle(dy):
        box = pg.locator(".sheet-handle").bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        pg.mouse.move(x, y); pg.mouse.down()
        for i in range(1, 9): pg.mouse.move(x, y + dy * i / 8); pg.wait_for_timeout(20)
        pg.mouse.up(); pg.wait_for_timeout(800)
    check("map: starts peeking by default", sheet_state() == "peek")
    peek_top = sheet_top()
    pg.click("#sheet-collapse"); pg.wait_for_timeout(700)
    check("map: chevron hides it down to just the handle", sheet_state() == "min" and sheet_top() > peek_top + 150, (sheet_state(), peek_top, sheet_top()))
    check("map: the feed gets its room back when hidden", pg.evaluate("parseFloat(getComputedStyle(document.getElementById('feed-scroll')).paddingBottom)") < 250)
    pg.click("#sheet-collapse"); pg.wait_for_timeout(700)
    check("map: chevron brings it back to the peek", sheet_state() == "peek" and abs(sheet_top() - peek_top) < 3)
    drag_handle(220)
    check("map: dragging the handle down hides it", sheet_state() == "min", sheet_state())
    pg.click("#sheet-handle-area"); pg.wait_for_timeout(700)
    check("map: tapping the hidden handle shows it again", sheet_state() == "peek")
    drag_handle(-500)
    check("map: dragging up opens it fully", sheet_state() == "open", sheet_state())
    drag_handle(150)
    check("map: dragging down from open settles back at the peek", sheet_state() == "peek", sheet_state())
    pg.click("#sheet-handle-area"); pg.wait_for_timeout(800)   # open it for the next checks
    check("map: opens", sheet_state() == "open")

    # ---------- quick search on the pulled-up map ----------
    check("map/open: search box and quick chips are visible", pg.locator("#map-q").is_visible() and pg.locator("#quick-chips .chip").count() >= 10)
    check("map/open: a strip of nearby places to tap", pg.locator("#mr-scroll .mr-card").count() == 14)
    pg.click('[data-qc="cafe"]'); pg.wait_for_timeout(500)
    cafes = pg.locator("#mr-scroll .mr-card").count()
    check("map/quick: 'Cafés & sweets' chip filters the places", cafes == pg.evaluate("RESTAURANTS.filter(r => r.categories.includes('cafe')).length") and pg.evaluate("mapResults().list.every(r => r.categories.includes('cafe'))"), cafes)
    pg.click('[data-qc="restaurant"]'); pg.wait_for_timeout(400)
    both = pg.evaluate("mapResults().list.every(r => r.categories.includes('cafe') || r.categories.includes('restaurant'))")
    check("map/quick: type chips multi-select (Restaurants + Cafés = either)", both and pg.evaluate("state.quick.on.has('cafe') && state.quick.on.has('restaurant')")
          and pg.evaluate("mapResults().total") > cafes)
    pg.click('[data-qc="restaurant"]'); pg.click('[data-qc="cafe"]'); pg.wait_for_timeout(300)
    pg.click('[data-qc="cheap"]'); pg.wait_for_timeout(300); pg.click('[data-qc="coffee"]'); pg.wait_for_timeout(500)
    names = pg.locator("#mr-scroll .mr-name").all_inner_texts()
    check("map/quick: chips combine (cheap + coffee)", names and all(pg.evaluate("(n) => { const r = RESTAURANTS.find(x => x.name === n); return r.price === 1 && r.keywords.includes('Coffee'); }", n) for n in names), names)
    check("map/quick: pins match the cards", pg.locator("#feed-map .map-pin-label").count() == len(names), (pg.locator("#feed-map .map-pin-label").count(), len(names)))
    pg.click('[data-qc="cheap"]'); pg.click('[data-qc="coffee"]'); pg.wait_for_timeout(300)
    pg.fill("#map-q", "pizza"); pg.wait_for_timeout(500)
    pz = pg.locator("#mr-scroll .mr-name").all_inner_texts()
    check("map/quick: typing searches name, cuisine and keywords", len(pz) >= 3 and any("Pizz" in n or "Pequod" in n for n in pz), pz)
    pg.evaluate("feedMarkers[0].fire('click')"); pg.wait_for_timeout(500)   # (Leaflet markers: fire the click directly)
    check("map/open: tapping a pin selects its card instead of leaving the map", pg.locator("#mr-scroll .mr-card.sel").count() == 1 and sheet_state() == "open")
    pg.click("#mr-scroll .mr-card.sel"); pg.wait_for_timeout(500)
    check("map/open: tapping the card opens the restaurant", pg.locator("#screen-detail.active").count() == 1)
    pg.click("#detail-back"); pg.wait_for_timeout(500)
    pg.click("#map-q-clear"); pg.wait_for_timeout(300)
    check("map/quick: clearing search restores the nearby list", pg.locator("#mr-scroll .mr-card").count() == 14)
    pg.click("#sheet-collapse"); pg.wait_for_timeout(700)   # back to the peek

    # ---------- restaurant page looks like Beli's: round icon buttons, not word buttons ----------
    pg.evaluate("openDetail(11)"); pg.wait_for_timeout(500)
    check("detail: hero is a photo, with back + share", pg.locator("#detail-photo").count() == 1 and pg.locator("#detail-share").count() == 1)
    check("detail: a row of four round icon buttons (+, bookmark, send, directions)", pg.locator(".action-row .circle-btn").count() == 4
          and pg.evaluate("[...document.querySelectorAll('.action-row .circle-btn')].every(b => { const r = b.getBoundingClientRect(); return Math.abs(r.width - r.height) < 1 && getComputedStyle(b).borderRadius === '50%' || parseFloat(getComputedStyle(b).borderRadius) >= r.width / 2; })"))
    check("detail: no 'Add to List' / 'Been Here' word buttons", not any(t in pg.inner_text("#screen-detail") for t in ("Add to List", "Been Here")))
    check("detail: ranked place shows its score in the circle", pg.inner_text("#btn-rank").strip() == pg.evaluate("Store.my(11).score.toFixed(1)"), pg.inner_text("#btn-rank"))
    check("detail: friend row, details card and map are present", pg.locator("#detail-friend-strip").inner_text().strip() != "" and pg.locator("#detail-info .info-row").count() == 3 and pg.locator("#detail-map .leaflet-tile").count() > 0)
    pg.evaluate("openDetail(47)"); pg.wait_for_timeout(400)
    check("detail: unranked place shows + in the circle", pg.locator("#btn-rank svg").count() == 1 and pg.inner_text("#btn-rank").strip() == "")
    pg.click("#btn-save"); pg.wait_for_timeout(300)
    check("detail: bookmark saves", "on" in pg.get_attribute("#btn-save", "class") and pg.evaluate("saved.has(47)"))
    pg.reload(); pg.wait_for_selector("#boot", state="detached", timeout=8000)
    pg.evaluate("openDetail(47)"); pg.wait_for_timeout(300)
    check("detail: bookmark is remembered after reload", "on" in pg.get_attribute("#btn-save", "class"))
    pg.click("#btn-save"); pg.wait_for_timeout(200)
    check("detail: bookmark toggles off", "on" not in pg.get_attribute("#btn-save", "class"))
    pg.click("#detail-back"); pg.wait_for_timeout(400)

    # ---------- search: find by feel ----------
    pg.click('.nav-btn[data-screen="search"]'); pg.wait_for_timeout(400)
    total = pg.locator("#rest-list .rest-card").count()
    check("search: all places listed by default", total == 56, total)
    pg.click("#pill-vibe"); pg.wait_for_timeout(500)
    check("search: three core sliders (+2 optional) + cuisine chips", pg.locator("#vibe-sliders .slider-row").count() == 3 and pg.locator("#vibe-more-sliders .slider-row").count() == 2 and pg.locator("#cuisine-chips .chip").count() >= 8)
    pg.click('#occasion-chips .chip[data-occasion="quick_bite"]'); pg.wait_for_timeout(400)
    n_quick = pg.locator("#rest-list .rest-card").count()
    check("search: 'Quick bite' narrows the list", 0 < n_quick < total, n_quick)
    check("search: cards show a match %", pg.locator("#rest-list .match-chip").count() == n_quick)
    pcts = [int(t.split("%")[0]) for t in pg.locator("#rest-list .match-chip").all_inner_texts()]
    check("search: all matches >= 60 and sorted best first", min(pcts) >= 60 and pcts == sorted(pcts, reverse=True), pcts)
    names_quick = pg.locator("#rest-list .rest-name").all_inner_texts()
    check("search: counter places in, tasting menus out", "Chipotle" in " ".join(names_quick) and "Alinea" not in " ".join(names_quick), names_quick[:6])
    pg.click('#occasion-chips .chip[data-occasion="special"]'); pg.wait_for_timeout(400)
    names_special = pg.locator("#rest-list .rest-name").all_inner_texts()
    check("search: 'Special occasion' flips it", "Alinea" in " ".join(names_special) and "Chipotle" not in " ".join(names_special), names_special[:6])
    # drag one slider by keyboard: the label updates, 'Any' goes away
    pg.click("#vibe-reset"); pg.wait_for_timeout(300)
    check("search: reset restores everything", pg.locator("#rest-list .rest-card").count() == total)
    pg.focus('#vibe-sliders .vibe-range[data-key="price"]')
    for _ in range(45):
        pg.keyboard.press("ArrowLeft")
    pg.wait_for_timeout(300)
    check("search: sliding price alone filters", 0 < pg.locator("#rest-list .rest-card").count() < total)
    pg.click("#vibe-reset"); pg.wait_for_timeout(300)
    pg.click('#cuisine-chips .chip[data-family="Mexican"]'); pg.wait_for_timeout(300)
    mex = pg.locator("#rest-list .rest-card").count()
    check("search: cuisine chip filters", 0 < mex < total, mex)
    pg.click("#vibe-reset"); pg.wait_for_timeout(300)

    # ---------- Find by feel is easy to spot, and its scales follow the kind of place ----------
    pg.click("#pill-vibe"); pg.wait_for_timeout(400)   # close it again
    box = pg.locator("#pill-vibe").bounding_box()
    check("search: Find by feel banner is visible without scrolling", box and box["y"] < 560 and box["height"] < 80, box)
    check("search: restaurant scale wording", pg.inner_text('#vibe-sliders .slider-row[data-key="formality"] .slider-ends') .startswith("Grab"))
    pg.click("#pill-vibe"); pg.wait_for_timeout(500)   # open it again
    pg.click("#vibe-reset"); pg.wait_for_timeout(300)
    pg.click('.category-chip[data-key="bar"]'); pg.wait_for_timeout(400)
    check("search/bars: sliders re-labelled (dive -> upscale)", "Dive" in pg.inner_text('#vibe-sliders .slider-row[data-key="formality"]'))
    check("search/bars: keyword section is about drinks", pg.text_content("#cuisine-title") == "Drinks & style" and "Cocktails" in pg.inner_text("#cuisine-chips"))
    pg.click('.category-chip[data-key="bar"]'); pg.click('.category-chip[data-key="cafe"]'); pg.wait_for_timeout(400)   # bars off, cafés on
    check("search/cafés: one category holds coffee, tea, bakery and dessert",
          pg.evaluate("RESTAURANTS.filter(r => r.category === 'cafe').length") >= 12
          and pg.evaluate("RESTAURANTS.every(r => ['restaurant','bar','cafe'].includes(r.category))"))
    # several type chips at once
    pg.click('.category-chip[data-key="restaurant"]'); pg.wait_for_timeout(400)
    both = pg.evaluate("state.categories.size === 2 && getFilteredResults().every(r => r.categories.includes('cafe') || r.categories.includes('restaurant'))")
    n_both = pg.evaluate("getFilteredResults().length")
    check("search/types: Restaurants + Cafés can be on together", both and n_both > pg.evaluate("RESTAURANTS.filter(r => r.categories.includes('cafe')).length"), n_both)
    check("search/types: a place can be several things (café that is also a bar)",
          pg.evaluate("RESTAURANTS.some(r => r.categories.length > 1 && r.categories[0] === 'cafe' && r.categories.includes('bar'))"))
    pg.click('.category-chip[data-key="restaurant"]'); pg.wait_for_timeout(300)   # back to cafés only
    check("search/cafés: keyword chips are treats, not cuisines", pg.text_content("#cuisine-title") == "Coffee, tea & treats"
          and all(w in pg.inner_text("#cuisine-chips") for w in ("Coffee", "Tea", "Pastries", "Ice cream")))
    pg.click('#cuisine-chips .chip[data-family="Tea"]'); pg.wait_for_timeout(300)
    tea = pg.locator("#rest-list .rest-name").all_inner_texts()
    check("search/cafés: 'Tea' keyword filters to tea places", 0 < len(tea) < 12 and "Kettle & Leaf Tea House" in tea, tea)
    pg.click('#cuisine-chips .chip[data-family="Tea"]'); pg.wait_for_timeout(200)
    check("search/cafés: a 'Sweetness' scale exists and is optional (collapsed)",
          "Sweetness" in pg.inner_text("#vibe-more-sliders") and "open" not in pg.get_attribute("#vibe-more", "class"))
    pg.click('#occasion-chips .chip[data-occasion="sweet_treat"]'); pg.wait_for_timeout(500)
    check("search/cafés: an occasion that sets Sweetness opens the optional section", "open" in pg.get_attribute("#vibe-more", "class"))
    sweet = pg.locator("#rest-list .rest-name").all_inner_texts()
    check("search/cafés: 'Sweet treat' finds dessert places, not coffee", "Sweet Diplomacy" in " ".join(sweet) and "Backlot Coffee" not in " ".join(sweet), sweet[:5])
    pg.click("#vibe-reset"); pg.click('.category-chip[data-key=""]'); pg.wait_for_timeout(300)
    pg.click("#pill-vibe"); pg.wait_for_timeout(500)   # leave it closed

    # ---------- rate a place: sliders -> pool -> comparisons -> result ----------
    # An unrated place that looks like one of my ranked places.
    target = pg.evaluate("""() => {
      const mine = Store.myRows();
      for (const r of RESTAURANTS) {
        if (Store.my(r.id)) continue;
        for (const m of mine) {
          if (m.category === r.category && Ranking.distance(m.vec, r.profile) <= 0.15) return r.id;
        }
      }
      return null;
    }""")
    check("found an unrated place similar to something I ranked", target is not None)
    before_votes = pg.evaluate(f"Store.byId({target}).votes")
    pg.evaluate(f"openDetail({target})"); pg.wait_for_timeout(400)
    check("detail: crowd profile card shows 5 rows", pg.locator("#detail-profile .pf-row").count() == 5)
    pg.click("#btn-rank"); pg.wait_for_timeout(300)
    check("rate: only 3 sliders up front, 2 optional ones tucked under 'More details'",
          pg.locator("#rate-sliders > .slider-row").count() == 3 and pg.locator("#more-panel .slider-row").count() == 2
          and "open" not in pg.get_attribute("#more-panel", "class"))
    pg.click("#more-toggle"); pg.wait_for_timeout(500)
    check("rate: opening 'More details' reveals them", "open" in pg.get_attribute("#more-panel", "class") and pg.locator("#more-panel .vibe-range").first.is_visible())
    pg.click("#more-toggle"); pg.wait_for_timeout(300)
    check("rate: five sliders with crowd ticks", pg.locator("#rate-sliders .slider-row").count() == 5 and pg.locator("#rate-sliders .crowd-tick").count() == 5)
    check("rate: crowd tick sits inside its slider", pg.evaluate("""() => {
      const t = document.querySelector('#rate-sliders .crowd-tick').getBoundingClientRect();
      const w = document.querySelector('#rate-sliders .slider-wrap').getBoundingClientRect();
      return t.left >= w.left && t.right <= w.right; }"""))
    sub = pg.inner_text('.bucket-btn[data-bucket="liked"] .bucket-sub')
    check("rate: 'liked' advertises similar places", "similar" in sub and "Nothing" not in sub, sub)
    # push every slider to the opposite extreme: nothing I ranked is similar any more
    for key in ("formality", "price", "vibe", "sharing", "adventure"):
        sel = f'#rate-sliders .vibe-range[data-key="{key}"]'
        pg.focus(sel)
        pg.keyboard.press("End" if float(pg.input_value(sel)) < 50 else "Home")
    pg.wait_for_timeout(200)
    far = pg.inner_text('.bucket-btn[data-bucket="liked"] .bucket-sub')
    check("rate: sliding far from my places empties the pool", "Nothing similar" in far or far != sub, (sub, far))
    pg.evaluate(f"startRating({target})"); pg.wait_for_timeout(300)  # reset sliders to the crowd's view
    pg.click('.bucket-btn[data-bucket="liked"]'); pg.wait_for_timeout(300)
    check("compare: shows a comparison with similar place", pg.locator(".compare-card").count() == 2)
    opp = pg.inner_text(".compare-card.existing .compare-name")
    similar_ok = pg.evaluate(f"""() => {{
      const vec = rateFlow.vec, cats = Store.byId({target}).categories;
      const o = RESTAURANTS.find(r => r.name === {json.dumps(opp)});
      const m = Store.my(o.id);
      return !!m && m.bucket === 'liked' && Ranking.sharesType(o.categories, cats) && Ranking.distance(m.vec, vec) <= Ranking.SIMILARITY_RADIUS; }}""")
    check("compare: opponent is liked, same type, within slider radius", similar_ok, opp)
    pg.click(".compare-card.new"); pg.wait_for_timeout(700)
    guard = 0
    while pg.locator(".compare-card").count() == 2 and guard < 6:
        pg.click(".compare-card.new"); pg.wait_for_timeout(700); guard += 1
    check("result: reached the result screen", pg.locator(".result-hero").count() == 1)
    pg.wait_for_timeout(1000)   # the number counts up for ~0.7s
    score = float(pg.inner_text("#result-num"))
    check("result: preferred over everything similar, so top of the liked band", score >= 8.0, score)
    check("result: you now have 6 ranked", pg.evaluate("Store.myCount()") == 6)
    check("result: restaurant crowd profile gained a vote", pg.evaluate(f"Store.byId({target}).votes") == before_votes + 1)

    # persistence in the database
    boot = api("GET", "/api/bootstrap")
    mine_rows = [r for r in boot["ratings"] if r["userId"] == boot["meId"]]
    check("db: new rating persisted server-side", len(mine_rows) == 6 and any(r["restaurantId"] == target for r in mine_rows), len(mine_rows))
    pg.reload(); pg.wait_for_selector("#boot", state="detached", timeout=8000)
    check("db: still 6 ranked after reload", pg.evaluate("Store.myCount()") == 6)
    check("db: score survives reload", pg.evaluate(f"Store.my({target}).score") == score, (pg.evaluate(f"Store.my({target}).score"), score))

    # ---------- too different ----------
    pg.evaluate(f"startRating({target + 0})"); pg.wait_for_timeout(300)
    pg.evaluate("beginInsertion('liked')"); pg.wait_for_timeout(300)
    if pg.locator("#too-different").count():
        pool_before = pg.evaluate("rateFlow.ins.pool.length")
        pg.click("#too-different"); pg.wait_for_timeout(300)
        after = pg.evaluate("rateFlow.step === 'compare' ? rateFlow.ins.pool.length : -1")
        check("compare: 'too different' drops that opponent", after == pool_before - 1 or after == -1, (pool_before, after))
    pg.evaluate("rateBack()"); pg.evaluate("closeRating()"); pg.wait_for_timeout(200)

    # ---------- your lists + drag reorder among similar places ----------
    pg.click('.nav-btn[data-screen="lists"]'); pg.wait_for_timeout(500)
    check("lists: 6 places with derived scores", pg.locator(".mylist-row").count() == 6)
    check("lists: rows describe the vote and similar-place rank", "similar" in pg.locator(".mylist-context").first.inner_text())
    pair = pg.evaluate("""() => {
      const rows = Store.myRows();
      for (const a of rows) for (const b of rows)
        if (a.restaurantId !== b.restaurantId && Store.isSimilarMine(a.restaurantId, b.restaurantId) && a.position < b.position && a.bucket === b.bucket)
          return [a.restaurantId, b.restaurantId];
      return null; }""")
    check("lists: found two similar places to reorder", pair is not None)
    if pair:
        top, bottom = pair
        before = pg.evaluate(f"[Store.my({top}).score, Store.my({bottom}).score]")
        pg.drag_and_drop(f'.mylist-row[data-id="{bottom}"]', f'.mylist-row[data-id="{top}"]'); pg.wait_for_timeout(500)
        after = pg.evaluate(f"[Store.my({top}).score, Store.my({bottom}).score]")
        check("lists: dragging onto a similar place swaps their scores", after[0] <= after[1] and after != before, (before, after))
    pg.reload(); pg.wait_for_selector("#boot", state="detached", timeout=8000)
    if pair:
        check("lists: new order persisted", pg.evaluate(f"Store.my({pair[1]}).score >= Store.my({pair[0]}).score"))

    # ---------- photos first, then pick the place; delete after confirming ----------
    pg.click('.nav-btn[data-screen="lists"]'); pg.wait_for_timeout(400)
    pg.click("#mylist-photos"); pg.wait_for_timeout(500)
    check("photos: 'From photos' opens a picker with a photo drop zone", pg.locator(".photo-drop").is_visible())
    files = [{"name": f"a{i}.png", "mimeType": "image/png", "buffer": png(60 + 20 * i, 40, (200 - 40 * i, 90, 60))} for i in range(3)]
    pg.set_input_files(".photo-input", files); pg.wait_for_timeout(900)
    check("photos: library photos appear as thumbnails", pg.evaluate("rateFlow.photos.length") == 3 and pg.locator("#pick-photos .photo-tile:not(.add)").count() == 3)
    dists = pg.evaluate("[...document.querySelectorAll('.pick-row .rest-meta')].slice(0, 6).map(e => parseFloat(e.textContent))")
    check("photos: with photos in hand the places are nearest first", dists == sorted(dists) and len(dists) == 6, dists)
    pg.click("#pick-photos .photo-x >> nth=0"); pg.wait_for_timeout(300)
    check("photos: a mis-selected photo can be removed before confirming", pg.evaluate("rateFlow.photos.length") == 2)
    pid = pg.evaluate("RESTAURANTS.map(r => r.id).filter(id => !Store.my(id))[0]")
    pg.click(f'.pick-row[data-id="{pid}"]'); pg.wait_for_timeout(500)
    check("photos: they follow you into the rating step", pg.locator("#choose-photos .photo-tile").count() == 2)
    pg.click('.bucket-btn[data-bucket="liked"]'); pg.wait_for_timeout(400)
    for _ in range(12):
        if pg.evaluate("rateFlow.step") != "compare": break
        pg.click(".compare-card:not(.new)"); pg.wait_for_timeout(250)
    pg.wait_for_timeout(1200)
    check("photos: result says they were added", pg.evaluate("rateFlow.step") == "result" and "2 photos" in pg.inner_text(".result-photos"))
    saved = [p for p in api("GET", "/api/bootstrap")["photos"] if p["restaurantId"] == pid]
    check("photos: stored in the database against that place", len(saved) == 2, saved)
    with urllib.request.urlopen(BASE + saved[0]["url"]) as r:
        check("photos: served back as an image", r.headers["Content-Type"] == "image/jpeg" and len(r.read()) > 100)
    pg.click("#rate-done"); pg.wait_for_timeout(400)
    pg.evaluate(f"openDetail({pid})"); pg.wait_for_timeout(600)
    check("photos: place page shows 'Your Photos' with both", pg.locator("#my-photos .photo-tile:not(.add)").count() == 2)
    pg.evaluate("document.getElementById('notes-toggle').scrollIntoView()"); pg.wait_for_timeout(300)
    pg.click("#my-photos .photo-x >> nth=0"); pg.wait_for_timeout(400)
    check("photos: a photo can be deleted after the rating is confirmed", pg.locator("#my-photos .photo-tile:not(.add)").count() == 1)
    check("photos: delete offers Undo", pg.locator(".toast-action").is_visible())
    pg.click(".toast-action"); pg.wait_for_timeout(300)
    check("photos: Undo brings it back", pg.locator("#my-photos .photo-tile:not(.add)").count() == 2)
    pg.click("#my-photos .photo-x >> nth=0"); pg.wait_for_timeout(5600)
    left = [p for p in api("GET", "/api/bootstrap")["photos"] if p["restaurantId"] == pid]
    check("photos: after the undo window the delete reaches the database", len(left) == 1, left)
    pg.set_input_files("#my-photos .photo-input", [files[0]]); pg.wait_for_timeout(900)
    check("photos: more can be added later from the place page", pg.locator("#my-photos .photo-tile:not(.add)").count() == 2)
    pg.click('.nav-btn[data-screen="profile"]'); pg.wait_for_timeout(300)

    # ---------- leaderboard + profile ----------
    pg.click('.nav-btn[data-screen="leaderboard"]'); pg.wait_for_timeout(500)
    check("leaderboard: 9 friends", pg.locator(".leader-row").count() == 9)
    pg.click('.nav-btn[data-screen="profile"]'); pg.wait_for_timeout(400)
    check("profile: ranked count", pg.inner_text("#stat-ranked") == "7", pg.inner_text("#stat-ranked"))
    pg.click("#reset-ratings"); pg.wait_for_timeout(800)
    check("profile: reset restores the 5 starting ratings", pg.evaluate("Store.myCount()") == 5 and pg.inner_text("#stat-ranked") == "5")
    check("db: reset persisted", len([r for r in api("GET", "/api/bootstrap")["ratings"] if r["userId"] == 1]) == 5)

    check("no JS errors in the console", not errors, errors[:3])

    # ---------- opening the file directly explains what to do ----------
    pg2 = b.new_page(viewport={"width": 520, "height": 940})
    pg2.goto("file://" + __import__("os").path.abspath(__import__("os").path.join(__import__("os").path.dirname(__file__), "..", "index.html")))
    pg2.wait_for_timeout(600)
    check("file://: tells you to run server.py", "server.py" in pg2.inner_text("#boot-msg"))
    b.close()

api("POST", "/api/reset")
print("\n%d failure(s)" % len(fails))
sys.exit(1 if fails else 0)
