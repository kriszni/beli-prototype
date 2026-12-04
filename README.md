# Redesigning Beli's discovery and ranking flow

**Beli's ranking is its best idea. The path *to* a ranking (finding a place, trusting it, rating it) is where people get stuck.**
This is a working prototype of five changes to that path, each tied to a specific pain point.

<p align="center"><img src="assets/board-overview.png" alt="Four phones: map-first home, public ratings and comments, sliders then similar-only ranking, photos first" width="100%"></p>

> Concept project, not affiliated with or endorsed by Beli. All scores, reviews, friends and hours are fabricated. Beli is a trademark of its owner.

---

## The pain points, and what I changed

| # | Pain point | The fix | Where |
|---|---|---|---|
| 1 | Discovery is a list. *Where* things are is an afterthought. | A **map-centered "for you" home** with quick search | [§1](#1-discovery-starts-from-the-map-not-a-list) |
| 2 | Search is names and cuisines. I can't search by how a place *feels*. | **Find by vibe**: sliders and occasion shortcuts | [§2](#2-find-by-vibe) |
| 3 | I can't see what the wider public thinks of a place. | **Public ratings and comments** under every restaurant | [§3](#3-see-what-everyone-thinks-not-just-friends) |
| 4 | A place is forced into one category, and ranking unlike places is uncomparable. | **Multi-type places** and **similar-only comparisons** driven by sliders | [§4](#4-rating-friction-categories-and-comparing-unlike-things) |
| 5 | Rating starts from a blank search, though the photos are already on my phone. And a mis-selected photo can't be deleted once confirmed. | **Rate from your photos** (an option), and **delete any photo, with Undo** | [§5](#5-rating-friction-photos) |

Every fix is implemented, not mocked up: the data lives in SQLite, scores are computed from real rows, and an end-to-end browser test drives each flow.

---

## 1. Discovery starts from the map, not a list

**Pain point.** Beli's home is a feed. When I'm deciding where to eat *right now*, what I need to know is what's near me and open, and a feed doesn't answer that.

**Design.** The home screen keeps Beli's familiar layout and adds a **Recs near you** map sheet with three resting positions, so it never takes over:

<p align="center">
<img src="screenshots/home.png" width="190" alt="Home with the map peeking up from the bottom">
<img src="screenshots/home-map.png" width="190" alt="Map pulled up: pins, search box, quick chips and a strip of nearby places">
<img src="screenshots/home-map-quick.png" width="190" alt="Cafés + open now chips applied: the map zooms to the matches">
<img src="screenshots/home-map-hidden.png" width="190" alt="Map put away: just a handle above the nav">
</p>

- **Peek (default):** live pins and your location are visible without any tap, so the map is a *part of* the feed, not another tab.
- **Open:** drag up, or tap. A search box, chips (*Open now, Top rated, Restaurants, Bars, Cafés & sweets, Cheap eats, Date night, Coffee, Late night, Groups…*) and a swipeable strip of cards. Chips combine, the map zooms to the matches, a pin selects its card, a card opens the place.
- **Hidden:** drag down or tap the chevron, and the feed gets its space back. Nobody is forced to want a map.

I first shipped the map pulled up with *no* way to search from it, and no way to put it away. Both were wrong, and both are fixed above.

## 2. Find by vibe

**Pain point.** Search matches names and cuisines. But the question is usually "somewhere quiet to study", "a date-night place that isn't $$$$", "a cheap, loud pint". You can't ask for that.

**Design.** **Find by feel** sits right under the type chips (and as a chip on the home map). Open it and:

<p align="center">
<img src="screenshots/search-sliders.png" width="200" alt="Find by feel open for cafés: Study session shortcut, Setting, Price and Atmosphere sliders">
<img src="screenshots/search-types.png" width="200" alt="Type chips and the Find by feel banner above the results">
</p>

- **Occasion shortcuts** set a few sliders in one tap, and differ per type: *Date night / Quick bite / Special occasion* for restaurants, *Cheap pints / Fancy cocktails / Big group night* for bars, *Study session / Quick coffee / Sweet treat* for cafés.
- **Three sliders** (Formality or Setting, Price, Atmosphere), with two more tucked under an optional **More filters**. Only sliders you touch count; the rest read "Any".
- **Keywords** with a heading that fits the kind of place: *Cuisine* for restaurants, *Drinks & style* for bars, *Coffee, tea & treats* for cafés.
- Each result shows a **match %** against the place's crowd profile (the same sliders everyone rates with), weak matches are hidden, and **Sort: Best match** appears.

It's the same five sliders used to *rate* a place, so searching and rating speak one language.

## 3. See what everyone thinks, not just friends

**Pain point.** On a place's page you see friends' opinions. A place few of your friends have been to gives you almost nothing to go on.

**Design.** Under every restaurant: **What Your Friends Think** (their ranking, from their actual ratings), then **What Other Beli Users Think**: score, comment and how long ago, from the public. Above them, **How diners describe it** shows the place on the same sliders you use to rate it, averaged over everyone's votes, so the public's read is both a number and a *shape*.

<p align="center">
<img src="screenshots/detail.png" width="200" alt="Restaurant page header">
<img src="screenshots/detail-profile.png" width="200" alt="How diners describe it: five sliders with the crowd's average">
<img src="screenshots/detail-reviews.png" width="200" alt="Friends' reviews, then other Beli users' ratings and comments">
</p>

A place's profile is the mean of all users' slider votes, blended with a small editorial prior (worth two votes) so one vote can't swing it. When you rate a place, its description moves, and the result screen shows it.

## 4. Rating friction: categories and comparing unlike things

**Pain points.**
1. *Category.* A place gets one label. A coffee shop that turns into a wine bar at night is neither "café" nor "bar", and a filter can't find it as both.
2. *Uncomparable.* Beli's ranking is head-to-head, which is great until it asks you to pick between a taqueria and a tasting menu. There's no right answer, so you stop trusting the rank.

**Design, part one: places can be several things.** Type chips on search are **multi-select** (turn on *Restaurants + Cafés* and you get either), and places carry every type they are ("Café + Bar"). The same applies to the map's quick chips.

<p align="center">
<img src="screenshots/search-types.png" width="200" alt="Bars and Cafés selected together; results show 'Café + Restaurant' badges">
</p>

**Design, part two: describe the place first, then compare only what's comparable.**

<p align="center">
<img src="screenshots/rate-sliders.png" width="200" alt="Three sliders with orange ticks for where other diners put the place">
<img src="screenshots/rate-compare.png" width="200" alt="Head-to-head against a similar place, with 'Too different to compare'">
<img src="screenshots/rate-result.png" width="200" alt="Result: score and '#1 of 2 similar places you liked'">
</p>

1. Before ranking, slide **Formality, Price and Atmosphere** (two more, optional, tucked under *More details*, so the common path stays three taps). An orange tick shows where *other diners* put the place, and sensible defaults mean most people only nudge a slider or two.
2. While sliding, the sentiment buttons show how many **similar places you've ranked** and roughly how many taps it will take.
3. You're only compared with places in the **same sentiment, sharing a type, and close on the sliders**. A **Too different to compare** button is always there as an escape hatch.
4. A score is the place's position *among its similar neighbours*, inside the band its sentiment owns (liked 6.8–10, fine 3.4–6.7, didn't like 0–3.3). So the best taco counter and the best tasting menu can both be a 9.8, because they never compete.

Scales are worded per type, using the same five numbers: a bar's *Formality* becomes **Setting, Dive ↔ Upscale lounge**; a café's becomes **Grab & go ↔ Sit & stay**, with Sweetness and Menu scales replacing "dining style".

## 5. Rating friction: photos

**Pain points.**
- (a) *My photos are already in the Photos app.* Rating always starts from a blank search, and I have to find the place again.
- (b) *Mis-selecting is easy, and permanent.* Photo grids are fiddly, a butt-tap picks the wrong one, and once the rating is confirmed the photo can't be deleted.

**Design (a): photos are now a way in, not the only way.** Rating still starts the way it always did (search for the place). New: you *can* start from **Your Lists → From photos** (or *Rank a place → Start from your photos*). It opens your library, asks which place they're from (**nearest first**), and the photos ride along and attach when you confirm.

<p align="center">
<img src="screenshots/photos-start.png" width="200" alt="Rank a place with a 'Start from your photos' drop zone">
<img src="screenshots/photos-pick-place.png" width="200" alt="Three photos ready; places listed nearest first">
<img src="screenshots/photos-delete.png" width="200" alt="Your Photos on a place page with ✕ on each photo and an Undo toast">
</p>

**Design (b): mistakes are cheap to fix.**
- While choosing, every thumbnail has its own ✕.
- After confirming, the place's page has **Your Photos** with an ✕ on each, forever. Deleting shows **Undo** for five seconds (the server delete is deferred until then), which is faster and less annoying than a "Are you sure?" dialog.
- You can also add more photos to a place later.

**What I could *not* fix in a prototype:** the mis-tap itself. In the real app the photo picker is an OS component whose tap targets I don't control. What a web prototype can show is the recovery path (above), and a larger invisible hit area on the ✕. I'd rather say that than pretend.

---

## Design decisions worth calling out

- **Sliders never slow the common path.** Three sliders are required but pre-filled from the crowd; two more are optional. The goal is that rating stays *faster* than before, while giving the ranking something to compare on.
- **Escape hatches everywhere.** *Too different to compare*, *Undo*, drop-the-map, ✕ on photos. Every new capability comes with a cheap way out.
- **Scores are derived, never stored.** The database keeps raw facts (who rated what, in what order, with which slider values). Scores, neighbourhoods and crowd profiles are recomputed, so adding, removing or reordering a place correctly shifts its neighbours and nothing can drift out of sync.
- **Honest about limits.** Photo mis-taps are an OS problem; the slider weights are hand-tuned for 56 places.

## How I'd know it worked

I haven't run this with users, so there are no results here. These are the measures I'd put on it:

| Pain point | Signal |
|---|---|
| Map-centered home | Share of sessions that open the map; time from app open to opening a place page |
| Public ratings and comments | Page-to-want-to-try / rank rate on places with few friend ratings |
| Comparability | "Too different" taps per rating; ratings abandoned mid-comparison; re-ranks of the same place |
| Multi-type | Searches with 2+ types; share of ratings on multi-type places |
| Photos | Share of ratings started from photos; ratings with photos; photo delete and Undo rates |

---

## Try it

Python 3 only, nothing to install.

```bash
git clone https://github.com/kriszni/beli-prototype.git
cd beli-prototype
python3 server.py
```

Open **http://localhost:8765** (best in a desktop browser at least ~900px tall; it renders in a phone frame).

- The first run creates `db/beli.db` (SQLite) from the seed. Ratings and photos persist across reloads and restarts. An older database from a previous version is rebuilt automatically.
- `python3 server.py --reset` rebuilds it; the Profile tab also has *Reset demo data*. `--port 9000` changes the port; `BELI_DB=/path/file.db` uses a different database file.
- Needs internet for map tiles (OpenStreetMap), Leaflet, fonts and the place photos (Unsplash). Opening `index.html` directly shows a note to run the server.
- To try the photo flow: **Your Lists → From photos** and pick any images from your computer (on a phone, this opens the Photos app).

## How it's built

Plain HTML/CSS/JS front end in a phone frame, a ~340-line standard-library Python server, and SQLite. No build step, no cloud.

| Table | Holds |
|---|---|
| `users` | you, 9 friends, 12 community users |
| `restaurants` | 56 places with their `categories` (a list), keywords and editorial slider prior |
| `ratings` | (user, restaurant): sentiment bucket, list position, the five slider votes, note, time |
| `photos` | your photos (resized in the browser, stored as blobs), tied to a place or still unassigned |
| `feed_posts`, `featured_lists` | home-screen content |

API: `GET /api/bootstrap`, `PUT /api/rating`, `DELETE /api/rating/<id>`, `PUT /api/order`, `POST /api/photo`, `POST /api/photos/attach`, `GET|DELETE /api/photo/<id>`, `POST /api/reset`.

```
index.html               App shell: phone frame, screens, bottom nav
css/styles.css           Design system and motion (respects prefers-reduced-motion)
server.py                Static files + JSON API over SQLite
db/seed.py               Schema + deterministic demo data (restaurants.json)
js/ranking.js            Pure functions: similarity, shared-type rule, scores, binary insertion, crowd profile
js/store.js, js/api.js   Data layer: loads the DB, derives scores/profiles, saves ratings and photos
js/rating-flow.js        Photos → place → sliders → sentiment → comparisons → result; Your Lists
js/photos.js             Pick, resize and render photos
js/app.js                Home + map sheet, search + Find by feel, place page
assets/                  The two overview images (HTML source + PNG)
tests/                   Unit tests (ranking.test.html) and end-to-end test (e2e.py)
```

The data is fabricated: 56 places in Evanston and Chicago (the first 40 are real public places with approximate coordinates; the rest are invented placeholders), and friends', community ratings, reviews and hours are generated for the demo.

## Tests

- **Unit** (47): open `tests/ranking.test.html` in a browser. Similarity, shared types, the score table, insertion with skips, crowd profile and shrinkage.
- **End-to-end:** with the server running, `pip install playwright` and `python3 tests/e2e.py`. It drives the real UI: map states and quick search, multi-type filters, a full rating, the photo flow (pick, place, confirm, delete, undo, and that the delete reaches the database), persistence, drag reorder and reset. It resets the database before and after.

## Known limitations

- One local user, no accounts. Photo storage is local SQLite, fine for a demo, not for production.
- Weights, the 0.2 similarity radius and the 60% match cutoff are hand-tuned for 56 places. With few ranked places, a new place often has nothing similar to compare against, and lands mid-band with no comparisons, which is intended.
- With several types selected, slider wording follows the first selected type.
- Drag-to-reorder is mouse only. Distance is straight-line.
