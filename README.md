# Beli Search & Ranking Redesign: Interactive Prototype

A clickable, phone-sized web prototype for a class project on **redesigning how Beli ranks and searches restaurants**. The screens that were not redesigned mirror the real Beli app (home feed, featured lists, bottom nav). The redesigned parts are driven by one idea: **describe a place with sliders instead of boxing it into fixed categories.**

> Academic prototype, not affiliated with or endorsed by Beli. All scores, rankings, reviews, friends and hours are fabricated.

## Running it

The app now has a real (local) database, so it needs its small server. Python 3 is all you need; there is nothing to install.

```bash
git clone https://github.com/kriszni/beli-prototype.git
cd beli-prototype
python3 server.py
```

Then open **http://localhost:8765** (best in a desktop browser at least ~900px tall; it renders in a phone frame).

- The first run creates `db/beli.db` (SQLite) from the seed. Your ratings are saved there and survive reloads and restarts.
- `python3 server.py --reset` rebuilds the database from the seed. The Profile tab also has a *Reset demo data* button.
- `--port 9000` changes the port.
- Opening `index.html` directly (`file://`) shows a message pointing you here, because the page talks to the server's JSON API.
- You need an internet connection for the map tiles (OpenStreetMap), Leaflet and fonts (CDNs) and the photos (Unsplash). A missing photo falls back to a category icon.

**No AWS (or any cloud) is needed.** The server is Python's standard library plus SQLite. You would only reach for AWS to host it publicly or let many people use one shared database (see *Going beyond the prototype*).

## What changed

### 1. A smoother, Beli-style look

<img src="screenshots/home.png" align="right" width="230" alt="Home screen mirroring Beli: wordmark, search pill, Recs Nearby / Trending / Friend recs chips, featured lists, feed">

The old interface was boxy: hard edges, instant screen swaps, dropdowns that popped in. Everything is now soft and eased:

- Beli's palette (teal wordmark and nav, white background, light gray controls), Inter plus DM Serif Display, bigger radii, soft shadows, ring-style score badges.
- Screens fade and rise in; dropdowns, the location list and the *Find by feel* panel animate open; the map sheet glides on a spring-like curve; sliders have springy thumbs; list rows stagger in; images fade in; the score on the result screen counts up and pops; buttons press down.
- `prefers-reduced-motion` turns all of it off.

<br clear="right">

### 2. Home mirrors Beli's feed, with a map you can open, quick-search, or put away

<img src="screenshots/home-feed.png" align="right" width="190" alt="Home feed with a friend post">
<img src="screenshots/home-map-hidden.png" align="right" width="190" alt="Map hidden: just the handle above the nav">
<img src="screenshots/home-map-quick.png" align="right" width="190" alt="Map pulled up with search box, quick chips and a strip of matching places">

The home screen is laid out like Beli's current one: **beli** wordmark with calendar / bell / menu, a search pill, chips (plus a teal **Find by feel**), **Featured lists** with "You've been to 2 of 5" progress, then **Your feed** (friend posts with like, comment, share and want-to-try). The bottom nav matches too: Feed, Your Lists, a round Search button, Leaderboard, Profile.

The one deliberate difference is the map: a **Recs near you** sheet above the nav with three resting places.

- **Peek (default):** about 40% of the screen, with live pins and your location in view.
- **Open:** drag the handle up, tap the handle, or tap the map strip. The map fills the screen with **quick search**: a search box (name, cuisine, keyword, neighbourhood), chips (Open now, Top rated, Restaurants / Bars / Cafés & sweets, Cheap eats, Date night, Coffee, Dessert, Pizza, Cocktails, Late night, Groups, and Find by feel), and a swipeable strip of cards for the matching places. Chips combine, the map zooms to the matches, tapping a pin selects its card, and tapping a card opens the restaurant.
- **Hidden:** drag the handle down, or tap the chevron in the sheet header. Only the handle stays above the nav and the feed reclaims the space. Tap the handle or chevron to bring it back. A quick flick moves to the next resting place.

<br clear="right">

### 3. Rank with sliders, not groups

<img src="screenshots/rate-sliders.png" align="right" width="200" alt="Rating screen: three sliders with orange ticks showing where other diners put the place, and a collapsed 'More details' row">
<img src="screenshots/rate-more-details.png" align="right" width="200" alt="The optional 'More details' section expanded, with two more sliders">

Before you rank a place you describe it with **three sliders**: Formality, Price, Atmosphere. Two more (Dining style and Menu) are tucked under an optional **More details** row. They already have sensible defaults (what other diners say) and a one-line summary, so most people never need to open them. The orange tick on each slider marks where **other diners** put the place. While you slide, the three sentiment buttons update with how many **similar places** you have ranked, and a line shows which of your places these sliders resemble. Then you pick liked / fine / didn't like.

The scales are worded for the kind of place (same five numbers underneath):

| | Formality | Price | Atmosphere | *More: dining style* | *More: menu* |
|---|---|---|---|---|---|
| **Restaurants** | Grab & go ↔ Fine dining | $ ↔ $$$$ | Quiet ↔ Lively | Own plate ↔ Shared | Comfort ↔ Adventurous |
| **Bars** | Setting: Dive ↔ Upscale lounge | $ ↔ $$$$ | Chill ↔ Loud & rowdy | Crowd size: Date-sized ↔ Big groups | Drinks: Classic pours ↔ Craft cocktails |
| **Cafés & sweets** | Setting: Grab & go ↔ Sit & stay | $ ↔ $$$$ | Study-quiet ↔ Lively & social | Sweetness: Not sweet ↔ Dessert-y | Menu: Classics ↔ Specialty & creative |

<br clear="right">

### 4. You only compare against places that are close on the sliders

<img src="screenshots/rate-compare.png" align="right" width="200" alt="Comparison screen: new place versus one similar place from your list">
<img src="screenshots/rate-result.png" align="right" width="200" alt="Result: 8.8, '#1 of 2 similar places you liked', and the other scores that shifted">

The comparison pool is your places that are in the same sentiment, the same type (restaurant, bar, café, bakery, dessert), and **within a radius of your sliders**. Distance is a weighted RMS across the five sliders (formality 1.0, price 0.9, dining style 0.7, atmosphere 0.6, menu 0.5), radius 0.2. Comparing uses binary insertion, so it takes about log₂(pool + 1) taps. **Too different to compare** drops an opponent; using it twice suggests adjusting the sliders.

A place's score is its position **among its similar neighbours** inside the band owned by its sentiment (didn't like 0 to 3.3, fine 3.4 to 6.7, liked 6.8 to 10), shrunk toward the middle for small groups:

```
percentile = (n − r + 0.5 + α) / (n + 2α)          α = 1, r = rank among similar places, n = their count
score      = band_lo + percentile × (band_hi − band_lo)
```

So the score still means *how good is it for what it is*: the best taco counter and the best tasting menu can both be about 9.8 because they never compete. Scores are always **derived**, never stored, so adding, removing or re-ordering a place (or changing its sliders) recomputes its neighbourhood, and the result screen shows which other scores shifted.

<br clear="right">

### 5. A restaurant's category is calculated from everyone's votes

<img src="screenshots/detail-profile.png" align="right" width="230" alt="Restaurant page: 'How diners describe it' with five slider rows showing the crowd's average">

Every rating you (or anyone) submit includes the five slider values. A restaurant's profile, shown on its page under **How diners describe it**, is the **average of all users' votes**, blended with a small editorial prior (worth two votes) so a place with one vote doesn't swing wildly. Your own vote shows as an orange dot. When you rate a place, its profile moves, and the result screen shows the updated description ("How 7 diners describe it now"). The same profile is what search matches against.

<br clear="right">

### 6. Search by feel

<img src="screenshots/search-banner.png" align="right" width="200" alt="Search screen with the slim 'Find by feel' banner under the type chips">
<img src="screenshots/search-sliders.png" align="right" width="200" alt="Find by feel open for cafés: Study session shortcut, Setting / Price / Atmosphere sliders">

**Find by feel** is a slim banner right under the type chips (one glint and icon nudge on first view, then it stays quiet; it also shows "3 active" when you've set something). A teal chip on the home screen opens it too. It opens an animated panel with:

- **Occasion shortcuts** that just set a few sliders, different for each type: Date night / Quick bite / Special occasion for restaurants, Cheap pints / Fancy cocktails / Big group night for bars, Study session / Quick coffee / Sweet treat for cafés.
- **Three sliders** (Formality or Setting, Price, Atmosphere) and an optional **More filters** row with the other two. The labels follow the selected type chip.
- **Keywords**, with a heading that fits the kind of place: *Cuisine* (Pizza, Italian, Burgers, Mexican, Asian, Hot pot & grill, BBQ, Breakfast…) for restaurants, *Drinks & style* (Cocktails, Beer, Wine, Sports bar, Dive bar…) for bars, and *Coffee, tea & treats* (Coffee, Tea, Matcha, Boba, Pastries, Donuts, Cookies, Ice cream, Cakes & desserts, Study spot…) for cafés. Select several to match any of them.

Bakeries, dessert shops, coffee and tea places are **one category, "Cafés & Sweets"**, separated by keywords and by the Sweetness scale instead of by three separate chips. Only sliders you touch count (the rest read "Any"). Each result shows a **match %** against the crowd profile, results under 60% are hidden, and **Sort: Best match** appears.

<br clear="right">

<img src="screenshots/search-keywords.png" align="right" width="200" alt="Café keywords: Coffee, Tea, Pastries, Ice cream and a Sweetness slider">
<img src="screenshots/search-bars.png" align="right" width="200" alt="Bars: Setting runs from Dive to Upscale lounge, with drink keywords">

Left: café keywords and the Sweetness scale. Right: the same panel for bars (dive to upscale, noise level, drink words).

<br clear="right">

### 7. Restaurant page, laid out like Beli's

<img src="screenshots/detail.png" align="right" width="200" alt="Restaurant page: photo header, name, score, round + / bookmark / send / directions buttons, friend row">
<img src="screenshots/detail-info.png" align="right" width="200" alt="Details card with address, hours and a map">

The page now follows Beli's restaurant screen instead of our earlier word-button layout:

- A **photo header** with back and share buttons, then the name, cuisine · price · neighbourhood, open status and distance, and the score ring.
- Beli's row of **round icon buttons**: a **+** to rank it (it becomes your score once you've ranked it; tap to re-rank), a **bookmark** for want-to-try (remembered in your browser and shared with the check on feed posts), **send**, and **directions**.
- A **friend row** ("Diego and Theo ranked this" with avatars and your friends' score), your rating card, then our redesign's **How diners describe it** card, popular dishes, a **Details** card (address, hours, what it is) with a map, your notes, friends' reviews and other users' reviews.

<br clear="right">

### 8. Your Lists, drag to reorder, and the rest

<img src="screenshots/lists.png" align="right" width="200" alt="Your Lists with scores and context lines like '#1 of 2 similar places you liked'">
<img src="screenshots/featured-list.png" align="right" width="200" alt="Featured list with progress bar">

- **Your Lists** ranks everything you've rated by score, with type filters and a context line ("#2 of 3 similar places you liked"). Drag a row onto a **similar** place to swap their order; other drops are refused, since they would not change any score.
- **Restaurant page:** your rating card (edit sliders and re-rank, or remove), the crowd profile, popular dishes, notes, friends' reviews (from their real ratings in the database) and other users' reviews.
- **Leaderboard** and **Profile** (stats, reset) are supporting screens.
- Recommendation score for *Friend recs* / the Friends toggle: a shrunk mean of friends' scores, `(Σ score + 2 × prior) / (count + 2)`.

<br clear="right">

## Data and the database

Start fresh: **you have only five ratings**; everything else is seeded as other people's data so crowd profiles and friend scores have something to average.

`db/beli.db` (SQLite, created from `db/seed.py` + `db/restaurants.json`) stores only **raw facts**:

| Table | Holds |
|---|---|
| `users` | you, 9 friends (with a taste-match %), 12 community users |
| `restaurants` | 56 places, their keywords, and their editorial prior for the five sliders |
| `ratings` | one row per (user, restaurant): sentiment bucket, position in that user's bucket list, the five slider votes, note, time |
| `feed_posts`, `featured_lists` | home-screen content |

Scores, similar-place neighbourhoods, crowd profiles and the general score are **computed** in the browser (`js/store.js`, using the single tested implementation in `js/ranking.js`). `server.py` is a ~230-line standard-library JSON API (`GET /api/bootstrap`, `PUT /api/rating`, `DELETE /api/rating/<id>`, `PUT /api/order`, `POST /api/reset`) plus a static file server that never caches and does not expose `db/`.

- 56 places in Evanston and Chicago (34 restaurants, 8 bars, 14 cafés & sweets). The first 40 are real public places with approximate coordinates; the rest (hot pot / grill places, plus extra cafés and bars so those sections have variety) are invented placeholders, apart from Chipotle.
- Friends' and community ratings, votes, reviews, feed posts and hours are generated (deterministically) for the demo, not pulled from any real service.
- Maps use [Leaflet](https://leafletjs.com/) with OpenStreetMap tiles. Distances are straight-line.

## Project structure

```
index.html               App shell: phone frame, screens, bottom nav
css/styles.css           Design system and all motion
server.py                Local server: static files + JSON API over SQLite
db/seed.py               Schema + deterministic demo data (restaurants.json)
js/ranking.js            Pure functions: similarity, scores, binary insertion, crowd profile, rec score
js/store.js, js/api.js   Data layer: loads the DB, derives scores/profiles, saves ratings
js/rating-flow.js        Sliders → sentiment → comparisons → result, and the Your Lists view
js/app.js                Home, featured lists, slide-up map, search + Find by feel, detail, leaderboard
js/ui.js, js/icons.js    Slider component, toast, count-up, inline SVG icons
data/reference.js        Neighbourhoods, formatting helpers
tests/ranking.test.html  46 unit tests for js/ranking.js (open in a browser)
tests/e2e.py             End-to-end browser test (Playwright)
screenshots/             Images in this README
```

## Tests

- **Unit tests:** open `tests/ranking.test.html` in a browser (no server needed). They cover similarity and match %, the score table, the insertion machine with skips, mapping into a full list, crowd profile and score shrinkage, and the recommendation score.
- **End-to-end:** with the server running, `pip install playwright` and `python3 tests/e2e.py`. It drives the real UI in Chrome: home and the slide-up sheet, search sliders and cuisine filters, a full rating (sliders → similar pool → comparisons → result), persistence across reload, drag reorder, reset, and the `file://` message. It resets the database before and after.

## Known limitations

- Single local user; there are no accounts. For this prototype "you" is user 1 in the database.
- Slider weights, the radius (0.2) and the 60% match cutoff are hand-tuned for a 56-place demo; a real product would tune them on data. With only a handful of ranked places, many new places have nothing similar to compare against (they then land mid-band with no comparisons, which is intended).
- Keywords are derived from each place's cuisine and tags with simple pattern rules, and the five sliders were chosen for this demo; other dimensions (service speed, dietary options) would slot in the same way. Because a café's "Setting" and a restaurant's "Formality" share one number, searching across *All* types uses the restaurant wording.
- Drag-to-reorder uses HTML5 drag and drop: mouse only, not touch.
- "Add to List", comments, sharing and the notes/photo uploader are placeholders.
- Distance and "nearby" use straight-line distance, not travel time.

## Going beyond the prototype

To let other people try it you could host `server.py` on something small (an EC2 or Lightsail instance, Fly.io, Render) and keep `db/beli.db` on its disk. To make it multi-user you would add accounts and move SQLite to Postgres (RDS), and move scoring server-side. None of that is needed to demo or grade the idea.
