# Beli Search Redesign — Interactive Prototype

A clickable, mobile-style web prototype built for a class project on **redesigning the search experience of Beli** (the restaurant tracking and recommendation app). It recreates the look and feel of the current Beli interface and layers on the proposed search changes, backed by a fake local restaurant dataset for the Evanston / Chicago area.

> This is an academic prototype. It is not affiliated with or endorsed by Beli. All scores, rankings, reviews, friend activity, and hours are fabricated.

## Running it

No build step or server needed.

1. Clone the repo.
2. Open `index.html` in a browser (Chrome recommended).

An internet connection is required for the map tiles (OpenStreetMap), the Leaflet library (unpkg CDN), and the restaurant photos (Unsplash). If a photo fails to load, the UI falls back to a category icon.

Best viewed in a desktop browser window at least ~900px tall, since the app renders inside a phone-sized frame.

## Key design changes

### Map-first landing page

<img src="screenshots/feed-map.png" align="right" width="230" alt="Feed screen: full-screen map with nearby spots and a draggable bottom sheet">

The Feed opens on a Google-Maps-style full-screen map centered on "you," with nearby spots shown as score pins. Tapping a pin opens that restaurant's page. Friend activity lives in a bottom sheet you can drag up to expand and down to collapse, so the map stays the primary surface.

<br clear="right">

### Location-aware search

<img src="screenshots/search-location.png" align="right" width="230" alt="Search screen with the location bar open, showing nearby-area suggestions">

Search results are anchored to a location, not just a query:

- A **location bar** under the search box defaults to Chicago and suggests nearby areas (Evanston, Rogers Park, Lincoln Park, etc.) as you type. Changing it recomputes every distance.
- **Distance** is shown on every result and can be used to sort.
- **Price** and **Sort** (Top Rated / Distance / A–Z) are dropdown menus, alongside an Open Now toggle and category chips (Restaurants, Bars, Coffee & Tea, Bakeries, Dessert).
- Text search covers name, cuisine, neighborhood, and tags.

<br clear="right">

### General vs. Friends scores

<img src="screenshots/search-friends-score.png" align="right" width="230" alt="Search results with the Friends score toggle selected">

A **General / Friends** toggle switches the score shown on every card, map pin, and restaurant page between the overall Beli score and the score from people you follow. Spots no friend has rated show "N/A" instead of a misleading number, and results re-sort by whichever score is active.

<br clear="right">

### Map search with zoom-aware labels

<img src="screenshots/search-map-zoomed-in.png" align="right" width="200" alt="Search map zoomed in: restaurant names appear next to pins">
<img src="screenshots/search-map-zoomed-out.png" align="right" width="200" alt="Search map zoomed out: score pins only">

Search results can be viewed on a map. Showing every name at once turns into overlapping, unreadable text, so pins show only their score when zoomed out (left) and reveal restaurant names once you zoom in far enough to read them (right).

<br clear="right">

### Restaurant page: where it is and what to order

<img src="screenshots/detail-map-dishes.png" align="right" width="230" alt="Restaurant page with an interactive map, popular dishes, and a notes section">

The top of each restaurant page is an interactive map of its location instead of a static photo. Below it are a **Popular Dishes** photo strip and a collapsible **Your Notes & Photos** section.

<br clear="right">

### Restaurant page: friends *and* other Beli users

<img src="screenshots/detail-reviews.png" align="right" width="230" alt="Restaurant page showing friend reviews with photos, followed by reviews from other Beli users">

Reviews aren't limited to your friends. **What Your Friends Think** shows photo-rich review cards with notes, likes, and timestamps, and **What Other Beli Users Think** adds scored comments from the wider community, so you can still judge a place when none of your friends have been.

<br clear="right">

### Lists and Profile

Lightweight supporting screens: rankings, a friend-match leaderboard, and profile stats.

## Project structure

```
index.html            App shell: phone frame, screens, bottom nav
css/styles.css        All styling
js/app.js             State, rendering, filtering/sorting, maps, bottom sheet
data/restaurants.js   Mock dataset, neighborhoods, and helper functions
screenshots/          Images used in this README
```

## About the data

- 40 restaurants, bars, cafes, bakeries, and dessert spots in Evanston and Chicago. Names and approximate addresses/coordinates are real public places, so the prototype feels grounded in a real neighborhood.
- Everything else (scores, friend scores, review counts, hours, friend and community reviews) is invented.
- The data was **not** pulled live from the Google Maps API. It is a static, hand-built local dataset, so the prototype works without API keys or billing. Distances are straight-line (haversine) from the selected location.
- Maps use [Leaflet](https://leafletjs.com/) with OpenStreetMap tiles instead of Google Maps, which needs no API key.

## Known limitations

- Prototype only: no backend, accounts, or persistence. "Add to List," "Been Here," and the add (+) button are placeholders.
- With all 40 results on the map at once, pins overlap when zoomed out; zoom in or filter to declutter.
- "Distance" sorting and the Feed's "nearby" pins use straight-line distance, not travel time.
- Local asset URLs carry `?v=N` cache-busting query strings; bump them if edits don't appear after a refresh.
