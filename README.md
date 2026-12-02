# Beli Search Redesign — Interactive Prototype

A clickable, mobile-style web prototype built for a class project on **redesigning the search experience of Beli** (the restaurant tracking and recommendation app). It recreates the look and feel of the current Beli interface and layers on the proposed search changes, backed by a fake local restaurant dataset for the Evanston / Chicago area.

> This is an academic prototype. It is not affiliated with or endorsed by Beli. All scores, rankings, reviews, friend activity, and hours are fabricated.

## Screenshots

<table>
  <tr>
    <td align="center"><img src="screenshots/01-feed-map.png" width="240" alt="Feed map"><br><sub><b>Feed:</b> map landing page</sub></td>
    <td align="center"><img src="screenshots/02-feed-sheet-expanded.png" width="240" alt="Feed sheet expanded"><br><sub><b>Feed:</b> sheet dragged up</sub></td>
    <td align="center"><img src="screenshots/03-search-list.png" width="240" alt="Search list"><br><sub><b>Search:</b> results with distance</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="screenshots/04-search-sort-dropdown.png" width="240" alt="Sort dropdown"><br><sub><b>Search:</b> sort dropdown</sub></td>
    <td align="center"><img src="screenshots/05-search-location-suggestions.png" width="240" alt="Location suggestions"><br><sub><b>Search:</b> nearby-area suggestions</sub></td>
    <td align="center"><img src="screenshots/06-search-friends-score.png" width="240" alt="Friends score mode"><br><sub><b>Search:</b> Friends score mode</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="screenshots/07-search-map-zoomed-out.png" width="240" alt="Search map zoomed out"><br><sub><b>Map:</b> zoomed out (score pins only)</sub></td>
    <td align="center"><img src="screenshots/08-search-map-zoomed-in.png" width="240" alt="Search map zoomed in"><br><sub><b>Map:</b> zoomed in (names appear)</sub></td>
    <td align="center"><img src="screenshots/09-detail-top.png" width="240" alt="Restaurant detail"><br><sub><b>Detail:</b> map, dishes, notes</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="screenshots/10-detail-friends-reviews.png" width="240" alt="Friend reviews"><br><sub><b>Detail:</b> what your friends think</sub></td>
    <td align="center"><img src="screenshots/11-detail-community-reviews.png" width="240" alt="Community reviews"><br><sub><b>Detail:</b> what other Beli users think</sub></td>
    <td></td>
  </tr>
</table>

## Running it

No build step or server needed.

1. Clone the repo.
2. Open `index.html` in a browser (Chrome recommended).

An internet connection is required for the map tiles (OpenStreetMap), the Leaflet library (unpkg CDN), and the restaurant photos (Unsplash). If a photo fails to load, the UI falls back to a category icon.

Best viewed in a desktop browser window at least ~900px tall, since the app renders inside a phone-sized frame.

## What's in the prototype

**Feed (landing page)**
- Google-Maps-style full-screen map centered on "you," with nearby spots shown as score pins
- Draggable bottom sheet containing friend activity; drag up to expand, down to collapse
- Tap a pin or feed item to open the restaurant page

**Search (the focus of the redesign)**
- Text search across name, cuisine, neighborhood, and tags
- **Location bar** defaulting to Chicago, with autocomplete suggestions for nearby areas (Evanston, Rogers Park, Lincoln Park, etc.); changing it recomputes every distance
- **Distance** shown on each result
- Category chips (Restaurants, Bars, Coffee & Tea, Bakeries, Dessert)
- **Price** and **Sort** (Top Rated / Distance / A–Z) as dropdown menus, plus an Open Now toggle
- **General vs. Friends score toggle** that switches the score shown on every card, map pin, and detail page ("N/A" when no friend has rated a spot)
- List / Map toggle; on the map, restaurant names appear only once zoomed in far enough to read without overlap

**Restaurant detail page**
- Interactive map showing the restaurant's location
- Popular dishes photo strip
- Collapsible "Your Notes & Photos" section
- "What Your Friends Think" review cards (photos, notes, likes, timestamps)
- "What Other Beli Users Think" community reviews

**Lists and Profile** — lightweight supporting screens (rankings, friend-match leaderboard, profile stats).

## Project structure

```
index.html            App shell: phone frame, screens, bottom nav
css/styles.css        All styling
js/app.js             State, rendering, filtering/sorting, maps, bottom sheet
data/restaurants.js   Mock dataset, neighborhoods, and helper functions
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
