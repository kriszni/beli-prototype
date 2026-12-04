# Rethinking how I find, trust and rank places on Beli

I love Beli, and ranking restaurants head-to-head is the best part of it. But the steps leading up to a ranking (finding a place, deciding whether to trust it, then rating it) kept slowing me down. So I redesigned that path and built it as a working prototype you can click through.

<p align="center"><img src="assets/board-overview.png" alt="Five phones: map-centered home, find by vibe, public ratings and comments, similar-only ranking, rating from photos" width="100%"></p>

> A concept project, not affiliated with or endorsed by Beli. All scores, reviews, friends and hours are made up. Beli is a trademark of its owner.

---

## What got in my way, and what I changed

| # | What got in the way | What I changed | Details |
|---|---|---|---|
| 1 | The home feed is a list, and where things are feels like an afterthought. | A **map-centered home** with quick search | [§1](#1-start-from-the-map-not-a-list) |
| 2 | Search matches names and cuisines, but I usually want to search by how a place *feels*. | **Find by vibe**: sliders and occasion shortcuts | [§2](#2-find-by-vibe) |
| 3 | I can only really see what my friends think of a place. | **Public ratings and comments** under every restaurant | [§3](#3-see-what-everyone-thinks-not-just-friends) |
| 4 | A place gets one category, and ranking very different places against each other feels arbitrary. | **Places with more than one type**, and comparisons against **similar places only** | [§4](#4-categories-and-comparing-unlike-things) |
| 5 | Rating always starts from a blank search even though my photos are already on my phone, and a wrong photo can't be deleted once I confirm. | **Rate starting from your photos** (an option), and **delete any photo, with Undo** | [§5](#5-photos) |

All five are built, not mocked up. The data lives in SQLite, scores are calculated from real rows, and a browser test walks through every flow.

---

## 1. Start from the map, not a list

**What got in the way.** When I'm deciding where to eat right now, I want to know what's near me and open. A feed doesn't answer that.

**What I did.** The home screen keeps Beli's familiar layout and adds a **Recs near you** map that can sit in three positions, so it never takes over:

<p align="center">
<img src="screenshots/home.png" width="190" alt="Home with the map peeking up from the bottom">
<img src="screenshots/home-map.png" width="190" alt="Map pulled up with pins, a search box, quick chips and a strip of nearby places">
<img src="screenshots/home-map-quick.png" width="190" alt="Cafés and Open now selected, with the map zoomed to the matches">
<img src="screenshots/home-map-hidden.png" width="190" alt="Map put away, just a handle above the nav">
</p>

- **Peek (default):** pins and your location are visible without a tap, so the map is part of the feed instead of another tab.
- **Open:** drag up or tap. You get a search box, chips (*Open now, Top rated, Restaurants, Bars, Cafés & sweets, Cheap eats, Date night, Coffee, Late night, Groups*) and a swipeable strip of places. Chips stack, the map zooms to the matches, tapping a pin selects its card, and tapping a card opens the place.
- **Hidden:** drag down or tap the chevron and the feed gets its space back. Not everyone wants a map.

My first version let you pull the map up but gave you no way to search from it or put it away. Both are fixed now.

## 2. Find by vibe

**What got in the way.** What I usually want is "somewhere quiet to study," "a date night place that isn't $$$$," or "a cheap, loud pint." Name and cuisine search can't answer those.

**What I did.** **Find by feel** sits right under the type chips, and it's also a chip on the home map. Open it and you get:

<p align="center">
<img src="screenshots/search-sliders.png" width="200" alt="Find by feel open for cafés, with the Study session shortcut and Setting, Price and Atmosphere sliders">
<img src="screenshots/search-types.png" width="200" alt="Type chips and the Find by feel banner above the results">
</p>

- **Occasion shortcuts** that set a few sliders in one tap, and change with the type: *Date night / Quick bite / Special occasion* for restaurants, *Cheap pints / Fancy cocktails / Big group night* for bars, *Study session / Quick coffee / Sweet treat* for cafés.
- **Three sliders** (Formality or Setting, Price, Atmosphere), plus two more under an optional **More filters**. Only the sliders you touch count. The rest say "Any."
- **Keywords** with a heading that fits the kind of place: *Cuisine* for restaurants, *Drinks & style* for bars, *Coffee, tea & treats* for cafés.
- A **match %** on every result, based on how everyone describes the place on those same sliders. Weak matches are hidden, and **Sort: Best match** appears.

These are the same sliders you use to *rate* a place, so searching and rating work the same way.

## 3. See what everyone thinks, not just friends

**What got in the way.** On a place's page I see my friends' opinions. If none of them has been there, I have almost nothing to go on.

**What I did.** Every restaurant now has **What Your Friends Think** (from their actual ratings), then **What Other Beli Users Think** with each person's score, comment and how long ago they posted it. Above those, **How diners describe it** shows the place on the same sliders you rate with, averaged over everyone's votes. So the public's take is a number and also a shape.

<p align="center">
<img src="screenshots/detail.png" width="200" alt="Restaurant page header">
<img src="screenshots/detail-profile.png" width="200" alt="How diners describe it: five sliders showing the crowd's average">
<img src="screenshots/detail-reviews.png" width="200" alt="Friends' reviews, then other Beli users' ratings and comments">
</p>

A place's profile is the average of all users' slider votes, mixed with a small editorial starting point (worth two votes) so a single vote can't swing it. When you rate a place its description shifts, and the result screen shows you how.

## 4. Categories, and comparing unlike things

**What got in the way.**
1. *Categories.* A place gets one label. A coffee shop that turns into a wine bar at night is neither "café" nor "bar," and a filter can't find it as both.
2. *Comparing unlike places.* Head-to-head ranking is great until it asks me to choose between a taqueria and a tasting menu. There's no right answer, so I stop trusting the ranking.

**What I did, part one: places can be more than one thing.** The type chips in search are multi-select (turn on *Restaurants + Cafés* and you get either), and places show every type they are, like "Café + Bar." The quick chips on the map work the same way.

<p align="center">
<img src="screenshots/search-types.png" width="200" alt="Bars and Cafés selected together, with 'Café + Restaurant' badges on results">
</p>

**What I did, part two: describe it first, then compare only what's comparable.**

<p align="center">
<img src="screenshots/rate-sliders.png" width="200" alt="Three sliders with orange ticks showing where other diners put the place">
<img src="screenshots/rate-compare.png" width="200" alt="Head-to-head against a similar place, with a 'Too different to compare' button">
<img src="screenshots/rate-result.png" width="200" alt="Result: the score and '#1 of 2 similar places you liked'">
</p>

1. Before ranking, you slide **Formality, Price and Atmosphere**. Two more (dining style and menu) are optional, tucked under *More details*, so the usual path is still three quick moves. An orange tick shows where *other diners* put the place, and the starting positions come from them, so most people only nudge a slider or two.
2. As you slide, the sentiment buttons show how many **similar places you've already ranked** and about how many taps it will take.
3. You're only compared with places in the **same sentiment, sharing a type, and close on the sliders**. **Too different to compare** is always one tap away.
4. A score is the place's position *among its similar neighbours*, inside the band its sentiment owns (liked 6.8 to 10, fine 3.4 to 6.7, didn't like 0 to 3.3). That way the best taco counter and the best tasting menu can both be a 9.8, because they never compete.

The scales are worded for the type, using the same five numbers underneath. A bar's *Formality* becomes **Setting, from dive to upscale lounge**. A café's becomes **grab & go to sit & stay**, and Sweetness and Menu replace "dining style."

## 5. Photos

**What got in the way.**
- (a) My photos are already in the Photos app, but rating always starts from a blank search, so I have to find the place all over again.
- (b) It's easy to pick the wrong photo, and once the rating is confirmed there's no way to delete it.

**What I did for (a): photos are now one way in, not the only way.** Rating still starts the way it always did, by searching for the place. The new option is **Your Lists → From photos** (or *Rank a place → Start from your photos*). It opens your library, asks which place the photos are from (**nearest first**), and the photos come along and attach when you confirm.

<p align="center">
<img src="screenshots/photos-start.png" width="200" alt="Rank a place, with a 'Start from your photos' option at the top">
<img src="screenshots/photos-pick-place.png" width="200" alt="Three photos ready, with places listed nearest first">
<img src="screenshots/photos-delete.png" width="200" alt="Your Photos on a place page, with a ✕ on each photo and an Undo message">
</p>

**What I did for (b): mistakes are easy to fix.**
- While you're choosing, every thumbnail has its own ✕.
- After you confirm, the place's page has **Your Photos**, with a ✕ on each one for good. Deleting shows **Undo** for five seconds (the real delete waits until then). I prefer that to an "Are you sure?" popup, which just gets in the way.
- You can also add more photos to a place later.

**What I couldn't fix in a prototype:** the accidental tap itself. In the real app the photo picker belongs to the phone's OS, and I can't change its tap targets. A web prototype can only show how to recover (above), plus a larger invisible hit area on the ✕. I'd rather say that than pretend.

---

## A few choices I made

- **Sliders shouldn't slow rating down.** Three are required but pre-filled from the crowd, and two more are optional. I want rating to be faster than before while still giving the ranking something to compare on.
- **Everything new has a way out.** *Too different to compare*, *Undo*, putting the map away, a ✕ on every photo.
- **Scores are calculated, not stored.** The database only keeps the raw facts (who rated what, in what order, with which slider values). Scores, neighbourhoods and crowd profiles are worked out from those, so adding, removing or reordering a place always shifts its neighbours correctly and nothing gets out of sync.
- **Plain about the limits.** Wrong-photo taps are an OS problem, and the slider weights are tuned by hand for 56 places.

## How I'd measure it

I haven't tested this with real users, so there are no results here. These are the signals I'd track:

| Change | What I'd watch |
|---|---|
| Map-centered home | How often sessions open the map, and time from opening the app to opening a place |
| Find by vibe | Share of searches that use sliders or an occasion, and what happens after |
| Public ratings and comments | How often people rank or save places that few friends have been to |
| Comparing similar places | "Too different" taps per rating, ratings abandoned mid-comparison, re-ranks of the same place |
| More than one type | Searches with 2+ types, and ratings on multi-type places |
| Photos | Share of ratings started from photos, ratings with photos, and how often photos are deleted or undone |

---

## Try it

You only need Python 3. There's nothing to install.

```bash
git clone https://github.com/kriszni/beli-prototype.git
cd beli-prototype
python3 server.py
```

Open **http://localhost:8765** (a desktop browser at least ~900px tall works best, since it renders in a phone frame).

- The first run creates `db/beli.db` (SQLite) from the seed. Your ratings and photos stay put across reloads and restarts. An older database from a previous version is rebuilt automatically.
- `python3 server.py --reset` rebuilds it, and the Profile tab has a *Reset demo data* button. `--port 9000` changes the port, and `BELI_DB=/path/file.db` points to a different database file.
- It needs internet for the map tiles (OpenStreetMap), Leaflet, fonts and place photos (Unsplash). Opening `index.html` directly just shows a note to run the server.
- To try the photo flow, go to **Your Lists → From photos** and pick any images from your computer. On a phone this opens the Photos app.

## How it's built

A plain HTML/CSS/JS front end in a phone frame, a small standard-library Python server (about 340 lines), and SQLite. No build step and no cloud.

| Table | Holds |
|---|---|
| `users` | you, 9 friends, 12 community users |
| `restaurants` | 56 places, with their `categories` (a list), keywords and a starting slider profile |
| `ratings` | one row per (user, restaurant): sentiment, list position, the five slider votes, note, time |
| `photos` | your photos (resized in the browser, stored as blobs), tied to a place or not yet assigned |
| `feed_posts`, `featured_lists` | home-screen content |

API: `GET /api/bootstrap`, `PUT /api/rating`, `DELETE /api/rating/<id>`, `PUT /api/order`, `POST /api/photo`, `POST /api/photos/attach`, `GET|DELETE /api/photo/<id>`, `POST /api/reset`.

```
index.html               App shell: phone frame, screens, bottom nav
css/styles.css           Design system and motion (respects prefers-reduced-motion)
server.py                Static files + JSON API over SQLite
db/seed.py               Schema + repeatable demo data (restaurants.json)
js/ranking.js            Pure functions: similarity, shared-type rule, scores, binary insertion, crowd profile
js/store.js, js/api.js   Data layer: loads the DB, works out scores and profiles, saves ratings and photos
js/rating-flow.js        Photos → place → sliders → sentiment → comparisons → result, plus Your Lists
js/photos.js             Pick, resize and show photos
js/app.js                Home and map sheet, search and Find by feel, place page
assets/                  The overview images (HTML source and PNG)
tests/                   Unit tests (ranking.test.html) and end-to-end test (e2e.py)
```

The data is made up. There are 56 places in Evanston and Chicago (the first 40 are real public places with approximate coordinates, and the rest are invented placeholders). Friends' and community ratings, reviews and hours are generated for the demo, and comments are written to match the score they come with.

## Tests

- **Unit** (47): open `tests/ranking.test.html` in a browser. It covers similarity, shared types, the score table, comparisons with skips, crowd profiles and score smoothing.
- **End-to-end:** with the server running, `pip install playwright` and then `python3 tests/e2e.py`. It drives the real UI: the map states and quick search, multi-type filters, a full rating, the photo flow (pick, choose a place, confirm, delete, undo, and check the delete reaches the database), persistence, drag reorder and reset. It resets the database before and after.

## Known limitations

- One local user and no accounts. Photos are stored in local SQLite, which is fine for a demo but not for production.
- The weights, the 0.2 similarity radius and the 60% match cutoff are tuned by hand for 56 places. When you've ranked few places, a new one often has nothing similar to compare against, so it lands mid-band with no comparisons. That's intentional.
- With several types selected, slider wording follows the first one.
- Drag-to-reorder works with a mouse only. Distances are straight-line.
