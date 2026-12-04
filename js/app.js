// ===================== State =====================
const state = {
  screen: "feed",
  categories: new Set(), // search: type chips, several can be on at once; empty = all types
  query: "",
  openOnly: false,
  sort: "score", // score | match | trending | distance | name
  view: "list", // list | map
  ratingMode: "general", // general | friends
  location: USER_LOCATION,
  previousScreen: "feed",
  detailId: null,
  listCategory: null, // Your Lists type filter
  targets: {}, // search sliders the user has touched: { formality: 0.7, ... }
  occasion: null, // key of Ranking.OCCASIONS, when a shortcut set the sliders
  cuisines: new Set(), // search keywords (cuisine / drinks / treats), match any
  vibeOpen: false,
  sheet: "peek", // home map sheet: open | peek (default) | min
  quick: { q: "", on: new Set() }, // quick search on the pulled-up map
  mapSel: null, // selected place on that map
  moreOpen: false, // the optional sliders inside Find by feel
};

let searchMap = null;
let searchMarkers = [];
let detailMap = null;
let feedMap = null;
let feedMarkers = [];

// ===================== Helpers =====================
function getDisplayScore(r) {
  return state.ratingMode === "friends" ? r.friendsScore : r.score;
}

function scoreBadgeHTML(r, sizeClass) {
  const val = getDisplayScore(r);
  return `<div class="${sizeClass} ${getScoreColor(val)}">${val == null ? "N/A" : val.toFixed(1)}</div>`;
}

function distanceFor(r) {
  return haversineMiles(state.location.lat, state.location.lng, r.lat, r.lng);
}

function initials(name) {
  return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
}

// Muted, consistent avatar colours picked from the name.
const AVATAR_COLORS = ["#2f6b80", "#7a5c8f", "#b0673f", "#3f8a6b", "#8a6f3f", "#4a6fa5", "#a1475b", "#5d7a3a"];
function avatarColor(name) {
  return AVATAR_COLORS[seedFromString(name) % AVATAR_COLORS.length];
}

const PIN_COLORS = { "score-green": "#2f8f5b", "score-yellow": "#d99a2b", "score-red": "#c8503f", "score-none": "#b7b3a8" };

// Only reveal restaurant name labels on the map once zoomed in past this
// level, otherwise a full result set overlaps into unreadable text.
const PIN_LABEL_ZOOM_THRESHOLD = 15;
function setupZoomLabelToggle(map, containerEl) {
  const update = () => containerEl.classList.toggle("zoomed-in", map.getZoom() >= PIN_LABEL_ZOOM_THRESHOLD);
  map.on("zoomend", update);
  update();
}

function fallbackImage(category) {
  const meta = CATEGORY_META[category] || { icon: "🍴" };
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='480' height='320'><rect width='100%' height='100%' fill='#e8ecee'/><text x='50%' y='52%' font-size='72' text-anchor='middle' dominant-baseline='middle'>${meta.icon}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// ---- Want-to-try (the bookmark). Kept in this browser only. ----
const SAVED_KEY = "beli.saved";
const saved = new Set((() => { try { return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"); } catch (e) { return []; } })());
function toggleSaved(id) {
  const on = !saved.has(id);
  on ? saved.add(id) : saved.delete(id);
  try { localStorage.setItem(SAVED_KEY, JSON.stringify([...saved])); } catch (e) { /* private mode: just not remembered */ }
  return on;
}

// ===================== Navigation =====================
document.querySelectorAll(".nav-btn[data-screen]").forEach((btn) => {
  btn.addEventListener("click", () => showScreen(btn.dataset.screen));
});

document.getElementById("detail-back").addEventListener("click", () => {
  const back = state.previousScreen || "search";
  // Returning to a featured list needs its content back, not just the screen.
  showScreen(back === "featured" || back === "rate" || back === "detail" ? "feed" : back);
});
document.getElementById("featured-back").addEventListener("click", () => showScreen("feed"));

const NAV_FOR = { detail: null, rate: null, featured: "feed" };
function showScreen(name) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById(`screen-${name}`).classList.add("active");
  const navName = name in NAV_FOR ? NAV_FOR[name] : name;
  document.querySelectorAll(".nav-btn[data-screen]").forEach((b) => b.classList.toggle("active", b.dataset.screen === navName));
  state.screen = name;
  if (name === "search" && state.view === "map") setTimeout(() => searchMap && searchMap.invalidateSize(), 50);
  if (name === "feed") setTimeout(() => feedMap && feedMap.invalidateSize(), 50);
  if (name === "lists" && Store.meId) renderLists();
}

// ===================== Home (Beli's feed) =====================
document.getElementById("home-search").addEventListener("click", () => {
  showScreen("search");
  setTimeout(() => document.getElementById("search-input").focus(), 120);
});
document.getElementById("chip-feel").addEventListener("click", openFeelFromHome);
document.getElementById("chip-nearby").addEventListener("click", () => openSheet());
document.getElementById("chip-trending").addEventListener("click", () => {
  state.sort = "trending";
  setSortPill();
  showScreen("search");
  renderResults();
});
document.getElementById("chip-friends").addEventListener("click", () => {
  state.sort = "score";
  setSortPill();
  setRatingMode("friends");
  showScreen("search");
});
document.getElementById("see-all-lists").addEventListener("click", showFeaturedIndex);

function renderFeed() {
  renderFeatured();
  const list = document.getElementById("feed-list");
  list.innerHTML = Store.feedPosts.map(postHTML).join("");
  Icons.hydrate(list);

  list.querySelectorAll(".post").forEach((post) => {
    post.addEventListener("click", () => openDetail(Number(post.dataset.id)));
    const like = post.querySelector(".act.like");
    like.addEventListener("click", (e) => {
      e.stopPropagation();
      const on = like.classList.toggle("on");
      like.innerHTML = on ? Icons.heartfill : Icons.heart;
      like.classList.remove("pop"); void like.offsetWidth; like.classList.add("pop");
      const count = post.querySelector(".post-likes");
      const n = Number(count.dataset.n) + (on ? 1 : -1);
      count.dataset.n = n;
      count.textContent = `${n} like${n === 1 ? "" : "s"}`;
    });
    post.querySelector(".act.comment").addEventListener("click", (e) => { e.stopPropagation(); toast("Comments are not part of this prototype"); });
    post.querySelector(".act.send").addEventListener("click", (e) => { e.stopPropagation(); toast("Link copied (pretend)"); });
    const check = post.querySelector(".act.check");
    check.addEventListener("click", (e) => {
      e.stopPropagation();
      const on = toggleSaved(Number(post.dataset.id));
      check.classList.toggle("on", on);
      check.classList.remove("pop"); void check.offsetWidth; check.classList.add("pop");
      toast(on ? "Added to your want-to-try list" : "Removed from want-to-try");
    });
  });
  document.getElementById("sheet-subtitle").textContent = `near ${state.location.name}`;
}

function postHTML(p) {
  const r = Store.byId(p.restaurantId);
  const u = Store.user(p.userId);
  const score = Store.friendScoreOf(p.userId, r.id);
  const withHTML = p.withText
    ? ` <span class="post-with">with ${p.withText.replace(/^with /, "").split(", ").map((n) => `<b>${n}</b>`).join(", ")}</span>` : "";
  return `
    <article class="post" data-id="${r.id}">
      <div class="post-top">
        <div class="post-avatar" style="background:${avatarColor(u.name)}">${initials(u.name)}</div>
        <div class="post-meta">
          <div class="post-line"><b>${u.name}</b> ranked <b>${r.name}</b>${withHTML}</div>
          <div class="post-sub">${r.neighborhood}</div>
        </div>
        <div class="score-ring ${getScoreColor(score)}">${scoreText(score)}</div>
      </div>
      <div class="post-text"><b>${p.label}:</b> ${p.text}</div>
      <div class="post-likes" data-n="${p.likes}">${p.likes} like${p.likes === 1 ? "" : "s"}</div>
      <div class="post-actions">
        <button class="act like" aria-label="Like">${Icons.heart}</button>
        <button class="act comment" aria-label="Comment" data-icon="comment"></button>
        <button class="act send" aria-label="Share" data-icon="send"></button>
        <button class="act check ${saved.has(r.id) ? "on" : ""}" aria-label="Want to try" data-icon="check"></button>
      </div>
      <div class="post-time">${timeAgoFromMinutes(p.minutesAgo)}</div>
    </article>`;
}

// ---- Featured lists ----
function listProgress(list) {
  return { been: list.restaurantIds.filter((id) => Store.my(id)).length, total: list.restaurantIds.length };
}

function renderFeatured() {
  const row = document.getElementById("featured-row");
  row.innerHTML = Store.featuredLists.map((l) => {
    const { been, total } = listProgress(l);
    return `
      <button class="featured-card" data-id="${l.id}">
        <img src="${Store.byId(l.restaurantIds[0]).image}" alt="" onerror="this.onerror=null;this.src=fallbackImage('restaurant')" />
        <div class="featured-shade"></div>
        <div class="featured-text"><div class="featured-title">${l.title}</div><div class="featured-sub">You've been to ${been} of ${total}</div></div>
      </button>`;
  }).join("");
  row.querySelectorAll(".featured-card").forEach((c) => c.addEventListener("click", () => showFeatured(Number(c.dataset.id))));
}

function showFeatured(listId) {
  const l = Store.featuredLists.find((x) => x.id === listId);
  const { been, total } = listProgress(l);
  document.getElementById("featured-title").textContent = l.title;
  document.getElementById("featured-progress").innerHTML = `
    <div class="fp-text">You've been to <b>${been}</b> of ${total}</div>
    <div class="fp-bar"><div class="fp-fill" style="width:${(been / total) * 100}%"></div></div>`;
  const el = document.getElementById("featured-items");
  el.innerHTML = l.restaurantIds.map((id, i) => renderCard({ ...Store.byId(id), _distance: distanceFor(Store.byId(id)) }, i)).join("");
  wireCards(el);
  showScreen("featured");
}

function showFeaturedIndex() {
  document.getElementById("featured-title").textContent = "Featured lists";
  document.getElementById("featured-progress").innerHTML = "";
  const el = document.getElementById("featured-items");
  el.innerHTML = Store.featuredLists.map((l) => {
    const { been, total } = listProgress(l);
    return `
      <div class="rest-card list-index" data-list="${l.id}">
        <img src="${Store.byId(l.restaurantIds[0]).image}" alt="" onerror="this.onerror=null;this.src=fallbackImage('restaurant')" />
        <div class="rest-card-body"><div class="rest-name">${l.title}</div><div class="rest-meta">You've been to ${been} of ${total}</div></div>
      </div>`;
  }).join("");
  el.querySelectorAll(".list-index").forEach((c) => c.addEventListener("click", () => showFeatured(Number(c.dataset.list))));
  showScreen("featured");
}

// ===================== Slide-up map (Recs near you) =====================
function renderFeedMap() {
  const container = document.getElementById("feed-map");
  feedMap = L.map(container, { zoomControl: false });
  feedMap.setView(feedViewCenter(false), PEEK_ZOOM, { animate: false });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap contributors", maxZoom: 19 }).addTo(feedMap);
  L.control.zoom({ position: "bottomright" }).addTo(feedMap);
  setupZoomLabelToggle(feedMap, container);
  const youIcon = L.divIcon({ className: "", html: `<div class="map-pin-you"></div>`, iconSize: [20, 20], iconAnchor: [10, 10] });
  L.marker([state.location.lat, state.location.lng], { icon: youIcon, zIndexOffset: 1000 }).addTo(feedMap).bindPopup("You are here");
  renderFeedMarkers();
  // Tapping the visible strip of map (not a pin) pulls the sheet up.
  feedMap.on("click", () => { if (state.sheet === "peek") openSheet(); });
}

// While the sheet is peeking only the top strip of the map is visible, so the map is
// centred such that "you" sit in the middle of that strip rather than hidden below it.
function feedViewCenter(open) {
  const you = L.latLng(state.location.lat, state.location.lng);
  if (open || !feedMap) return you;
  const z = PEEK_ZOOM;
  const shift = feedMap.getSize().y / 2 - MAP_PEEK_H / 2;
  return feedMap.unproject(feedMap.project(you, z).add([0, shift]), z);
}
function focusFeedMap(open, animate = true) {
  if (!feedMap) return;
  feedMap.setView(feedViewCenter(open), open ? OPEN_ZOOM : PEEK_ZOOM, { animate, duration: 0.7 });
}

// ---- Quick search on the pulled-up map ----
const PIN_CAP = 40;
const hasKw = (r, ...ks) => r.keywords.some((k) => ks.includes(k));
const QUICK_CHIPS = [
  { id: "open", label: "Open now", test: (r) => r.openNow },
  { id: "top", label: "Top rated", test: (r) => (getDisplayScore(r) ?? 0) >= 8.5 },
  { id: "restaurant", label: "Restaurants", group: "cat", test: (r) => r.categories.includes("restaurant") },
  { id: "bar", label: "Bars", group: "cat", test: (r) => r.categories.includes("bar") },
  { id: "cafe", label: "Cafés & sweets", group: "cat", test: (r) => r.categories.includes("cafe") },
  { id: "cheap", label: "Cheap eats", test: (r) => r.price === 1 },
  { id: "date", label: "Date night", test: (r) => r.tags.includes("Date Night") },
  { id: "coffee", label: "Coffee", test: (r) => hasKw(r, "Coffee") },
  { id: "dessert", label: "Dessert", test: (r) => hasKw(r, "Ice cream", "Cakes & desserts", "Cookies", "Donuts") },
  { id: "pizza", label: "Pizza", test: (r) => hasKw(r, "Pizza") },
  { id: "cocktails", label: "Cocktails", test: (r) => hasKw(r, "Cocktails") },
  { id: "late", label: "Late night", test: (r) => r.tags.includes("Late Night") || /AM$/.test(r.closesAt) },
  { id: "group", label: "Groups", test: (r) => r.tags.includes("Group Friendly") || hasKw(r, "Hot pot & grill") },
];

// What the map (and its card strip) shows: the 14 nearest by default, or everything that
// matches the search text and chips (up to 40), nearest first (best score first for "Top rated").
// Type chips are "any of" (Restaurants + Cafés = places that are either); the others narrow further.
function matchesQuick(r, active) {
  const types = active.filter((c) => c.group === "cat");
  return (!types.length || types.some((c) => c.test(r))) && active.filter((c) => !c.group).every((c) => c.test(r));
}

function mapResults() {
  const q = state.quick.q.trim().toLowerCase();
  const active = QUICK_CHIPS.filter((c) => state.quick.on.has(c.id));
  const filtering = !!q || active.length > 0;
  const all = RESTAURANTS
    .filter((r) => (!q || (r.name + " " + r.cuisine.join(" ") + " " + r.keywords.join(" ") + " " + r.neighborhood + " " + r.tags.join(" ")).toLowerCase().includes(q))
      && matchesQuick(r, active))
    .map((r) => ({ ...r, _distance: distanceFor(r) }));
  all.sort(state.quick.on.has("top") ? (a, b) => (getDisplayScore(b) ?? -1) - (getDisplayScore(a) ?? -1) : (a, b) => a._distance - b._distance);
  return { list: all.slice(0, filtering ? PIN_CAP : 14), total: all.length, filtering };
}

function renderQuickChips() {
  const el = document.getElementById("quick-chips");
  el.innerHTML = `<button class="chip accent" id="qc-feel"><span data-icon="sliders"></span>Find by feel</button>` +
    QUICK_CHIPS.map((c) => `<button class="chip ${state.quick.on.has(c.id) ? "active" : ""}" data-qc="${c.id}">${c.label}</button>`).join("");
  Icons.hydrate(el);
  document.getElementById("qc-feel").addEventListener("click", openFeelFromHome);
  el.querySelectorAll("[data-qc]").forEach((chip) => chip.addEventListener("click", () => {
    const c = QUICK_CHIPS.find((x) => x.id === chip.dataset.qc);
    if (state.quick.on.has(c.id)) state.quick.on.delete(c.id);
    else state.quick.on.add(c.id);
    renderQuickChips();
    onQuickChange();
  }));
}

function onQuickChange() {
  state.mapSel = null;
  renderFeedMarkers();
  fitFeedMap();
}

document.getElementById("map-q").addEventListener("input", (e) => {
  state.quick.q = e.target.value;
  document.getElementById("map-q-clear").classList.toggle("show", !!e.target.value);
  onQuickChange();
});
document.getElementById("map-q-clear").addEventListener("click", () => {
  const input = document.getElementById("map-q");
  input.value = ""; state.quick.q = "";
  document.getElementById("map-q-clear").classList.remove("show");
  onQuickChange();
});

// Zoom to whatever matches (with room for the search tools above and the card strip below).
function fitFeedMap() {
  if (!feedMap) return;
  const { list, filtering } = mapResults();
  if (!filtering || !list.length) return focusFeedMap(state.sheet === "open");
  const pts = list.map((r) => [r.lat, r.lng]);
  feedMap.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [36, 130], paddingBottomRight: [36, 230], maxZoom: 15, animate: true, duration: 0.7 });
}

function renderFeedMarkers() {
  if (!feedMap) return;
  feedMarkers.forEach((m) => feedMap.removeLayer(m));
  feedMarkers = [];
  const { list, total, filtering } = mapResults();
  list.forEach((r) => {
    const val = getDisplayScore(r);
    const icon = L.divIcon({
      className: "",
      html: `<div class="map-pin-label ${r.id === state.mapSel ? "sel" : ""}"><span class="dot" style="background:${PIN_COLORS[getScoreColor(val)]}">${val == null ? "–" : val.toFixed(1)}</span><span class="pin-name">${r.name}</span></div>`,
      iconSize: [0, 0], iconAnchor: [0, 0],
    });
    const marker = L.marker([r.lat, r.lng], { icon, zIndexOffset: r.id === state.mapSel ? 800 : 0 }).addTo(feedMap);
    // Pulled up: a pin selects its card. Peeking: a pin goes straight to the restaurant.
    marker.on("click", () => (state.sheet === "open" ? selectMapPlace(r.id) : openDetail(r.id)));
    feedMarkers.push(marker);
  });

  document.getElementById("mr-head").textContent = filtering
    ? `${total} spot${total === 1 ? "" : "s"} match${total === 1 ? "es" : ""}${total > PIN_CAP ? ` · showing ${PIN_CAP}` : ""}`
    : `Nearest to ${state.location.name}`;
  const scroll = document.getElementById("mr-scroll");
  scroll.innerHTML = list.length ? list.map((r) => {
    const val = getDisplayScore(r);
    return `
      <button class="mr-card ${r.id === state.mapSel ? "sel" : ""}" data-id="${r.id}">
        <img src="${r.image}" alt="" onerror="this.onerror=null;this.src=fallbackImage('${r.category}')" />
        <div class="mr-info">
          <div class="mr-name">${r.name}</div>
          <div class="mr-meta">${"$".repeat(r.price)} · ${r.cuisine[0]} · ${formatDistance(r._distance)}</div>
          <div class="mr-open"><span class="${r.openNow ? "open-dot" : "closed-dot"}">●</span> ${r.openNow ? `Open until ${r.closesAt}` : "Closed now"}</div>
        </div>
        <div class="score-badge sm ${getScoreColor(val)}">${scoreText(val)}</div>
      </button>`;
  }).join("") : `<div class="mr-empty">Nothing matches. Try removing a chip.</div>`;
  scroll.querySelectorAll(".mr-card").forEach((c) => c.addEventListener("click", () => openDetail(Number(c.dataset.id))));
}

function selectMapPlace(id) {
  state.mapSel = id;
  renderFeedMarkers();
  const r = Store.byId(id);
  feedMap.panTo([r.lat, r.lng], { animate: true });
  const card = document.querySelector(`.mr-card[data-id="${id}"]`);
  if (card) card.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
}

document.getElementById("recenter-btn").addEventListener("click", () => focusFeedMap(state.sheet === "open"));

// ---- The sheet has three resting places: open (full map), peek (default), min (just the handle).
//      Drag the handle to any of them, tap it, or use the chevron button to hide/show. ----
const sheet = document.getElementById("map-sheet");
const handleArea = document.getElementById("sheet-handle-area");
const MAP_PEEK_H = 190;                       // a real strip of map when peeking
const NAV_H = 82, HANDLE_H = 58;
const PEEK_OFFSET = NAV_H + HANDLE_H + MAP_PEEK_H;
const MIN_OFFSET = NAV_H + HANDLE_H;          // handle bar only, sitting on the nav
const PEEK_ZOOM = 13, OPEN_ZOOM = 14;
const SNAPS = ["open", "peek", "min"];
let dragStartY = 0, dragStartTranslate = 0, dragging = false, dragMoved = 0, lastY = 0, lastT = 0, velocity = 0;

function sheetHeight() { return sheet.getBoundingClientRect().height; }
function snapTranslate(st) {
  const h = sheetHeight();
  return st === "open" ? 0 : st === "peek" ? h - PEEK_OFFSET : h - MIN_OFFSET;
}
function setSheetTranslate(px, animate) {
  sheet.classList.toggle("dragging", !animate);
  sheet.style.transform = `translateY(${Math.min(Math.max(px, 0), snapTranslate("min"))}px)`;
}
function setSheet(st, animate = true) {
  state.sheet = st;
  sheet.classList.toggle("open", st === "open");
  sheet.classList.toggle("min", st === "min");
  document.getElementById("screen-feed").classList.toggle("map-min", st === "min");
  setSheetTranslate(snapTranslate(st), animate);
  if (st !== "min") focusFeedMap(st === "open", animate);
  const btn = document.getElementById("sheet-collapse");
  btn.setAttribute("aria-label", st === "min" ? "Show map" : st === "open" ? "Shrink map" : "Hide map");
  document.getElementById("sheet-collapse-icon").innerHTML = st === "min" ? Icons.chevup : Icons.chevdown;
}
const openSheet = () => setSheet("open");
const closeSheet = () => setSheet("peek");
document.getElementById("sheet-collapse").addEventListener("click", () =>
  setSheet(state.sheet === "open" ? "peek" : state.sheet === "peek" ? "min" : "peek"));

handleArea.addEventListener("pointerdown", (e) => {
  if (e.target.closest("button")) return; // the chevron is a button, not a drag handle
  dragging = true; dragMoved = 0; dragStartY = lastY = e.clientY; lastT = e.timeStamp; velocity = 0;
  dragStartTranslate = new DOMMatrixReadOnly(getComputedStyle(sheet).transform).m42;
  handleArea.setPointerCapture(e.pointerId);
});
handleArea.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const dy = e.clientY - dragStartY;
  dragMoved = Math.max(dragMoved, Math.abs(dy));
  const dt = e.timeStamp - lastT;
  if (dt > 0) velocity = 0.6 * velocity + 0.4 * ((e.clientY - lastY) / dt); // px/ms, + is downward
  lastY = e.clientY; lastT = e.timeStamp;
  if (dragMoved > 4) setSheetTranslate(dragStartTranslate + dy, false);
});
handleArea.addEventListener("pointerup", () => {
  if (!dragging) return;
  dragging = false;
  if (dragMoved <= 4) return setSheet(state.sheet === "peek" ? "open" : "peek"); // a tap: peek <-> open, and un-hides when minimised
  const cur = new DOMMatrixReadOnly(getComputedStyle(sheet).transform).m42;
  const spots = SNAPS.map((st) => ({ st, t: snapTranslate(st) }));
  let target;
  if (Math.abs(velocity) > 0.4) {          // a flick goes to the next resting place in that direction
    target = velocity < 0 ? spots.filter((x) => x.t < cur - 4).pop() || spots[0]
                          : spots.find((x) => x.t > cur + 4) || spots[spots.length - 1];
  } else {
    target = spots.reduce((best, x) => (Math.abs(x.t - cur) < Math.abs(best.t - cur) ? x : best));
  }
  setSheet(target.st);
});

// ===================== Search: location =====================
const locationInput = document.getElementById("location-input");
const locationSuggestions = document.getElementById("location-suggestions");

function renderLocationSuggestions(filterText) {
  const q = (filterText || "").toLowerCase();
  const matches = NEIGHBORHOODS.filter((n) => n.name.toLowerCase().includes(q));
  locationSuggestions.innerHTML = matches.length
    ? matches.map((n) => `<div class="location-suggestion-item" data-name="${n.name}"><span class="pin" data-icon="pin"></span>${n.name}</div>`).join("")
    : `<div class="location-suggestion-item muted">No matching areas</div>`;
  Icons.hydrate(locationSuggestions);
  locationSuggestions.querySelectorAll(".location-suggestion-item[data-name]").forEach((item) =>
    item.addEventListener("click", () => selectLocation(NEIGHBORHOODS.find((x) => x.name === item.dataset.name))));
  locationSuggestions.classList.add("open");
}

function selectLocation(n) {
  state.location = n;
  locationInput.value = n.name;
  locationSuggestions.classList.remove("open");
  renderResults();
  renderFeedMarkers();
  focusFeedMap(state.sheet === "open");
  document.getElementById("sheet-subtitle").textContent = `near ${n.name}`;
}

locationInput.addEventListener("focus", () => renderLocationSuggestions(""));
locationInput.addEventListener("input", (e) => renderLocationSuggestions(e.target.value));
document.addEventListener("click", (e) => {
  if (!e.target.closest(".location-bar-wrap")) locationSuggestions.classList.remove("open");
});

// ===================== Search: type chips =====================
function renderCategoryRow() {
  const row = document.getElementById("category-row");
  const chips = [{ key: null, label: "All", icon: "🍴" }, ...Object.entries(CATEGORY_META).map(([key, m]) => ({ key, label: m.label, icon: m.icon }))];
  const isOn = (c) => (c.key ? state.categories.has(c.key) : state.categories.size === 0);
  row.innerHTML = chips.map((c) => `
    <button class="category-chip ${isOn(c) ? "active" : ""}" data-key="${c.key ?? ""}" aria-pressed="${isOn(c)}">
      <span class="circle">${c.icon}</span><span class="label">${c.label}</span>
    </button>`).join("");
  row.querySelectorAll(".category-chip").forEach((chip) =>
    chip.addEventListener("click", () => {
      // Tap several to see places that are any of them (a café that is also a wine bar);
      // "All" clears the selection.
      const key = chip.dataset.key;
      if (!key) state.categories.clear();
      else if (state.categories.has(key)) state.categories.delete(key);
      else state.categories.add(key);
      renderCategoryRow();
      // The sliders, occasions and keyword chips are worded for the kind of place.
      if (state.occasion && !(state.occasion in Ranking.occasionsFor(vibeCategory()))) state.occasion = null;
      renderVibePanel();
      afterVibeChange();
    }));
}

// ===================== Search: sort / open now =====================
function sortOptions() {
  const opts = [{ value: "score", label: "Top Rated" }];
  if (Object.keys(state.targets).length) opts.unshift({ value: "match", label: "Best match" });
  opts.push({ value: "trending", label: "Trending" }, { value: "distance", label: "Distance" }, { value: "name", label: "A–Z" });
  return opts;
}

function setSortPill() {
  const opt = sortOptions().find((o) => o.value === state.sort) || { label: "Top Rated" };
  document.querySelector('.pill[data-filter="sort"] .pill-text').textContent = `Sort: ${opt.label}`;
}

function positionDropdown(menu, pillEl) {
  const screenEl = document.getElementById("screen-search");
  const pill = pillEl.getBoundingClientRect(), scr = screenEl.getBoundingClientRect();
  menu.style.left = `${pill.left - scr.left + screenEl.scrollLeft}px`;
  menu.style.top = `${pill.bottom - scr.top + screenEl.scrollTop + 6}px`;
}

function buildDropdown(menuKey, options, currentValue, onSelect) {
  const menu = document.querySelector(`.dropdown-menu[data-menu="${menuKey}"]`);
  menu.innerHTML = options.map((o) => `<div class="dropdown-option ${o.value === currentValue ? "selected" : ""}" data-value="${o.value}">${o.label}<span class="check" data-icon="check"></span></div>`).join("");
  Icons.hydrate(menu);
  menu.querySelectorAll(".dropdown-option").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      onSelect(options.find((o) => String(o.value) === el.dataset.value).value);
      closeAllDropdowns();
    }));
  return menu;
}

function closeAllDropdowns() {
  document.querySelectorAll(".dropdown-menu.open").forEach((m) => m.classList.remove("open"));
}

document.querySelectorAll(".pill[data-filter]").forEach((pill) => {
  pill.addEventListener("click", (e) => {
    const type = pill.dataset.filter;
    if (type === "open") {
      state.openOnly = !state.openOnly;
      pill.classList.toggle("active", state.openOnly);
      return renderResults();
    }
    if (type === "vibe") return toggleVibePanel();
    e.stopPropagation();
    const menuEl = document.querySelector(`.dropdown-menu[data-menu="${type}"]`);
    const wasOpen = menuEl.classList.contains("open");
    closeAllDropdowns();
    if (wasOpen) return;
    const menu = buildDropdown("sort", sortOptions(), state.sort, (val) => {
      state.sort = val;
      setSortPill();
      renderResults();
    });
    positionDropdown(menu, pill);
    menu.classList.add("open");
  });
});
document.addEventListener("click", closeAllDropdowns);

// ===================== Search: find by feel (sliders) =====================
// Sliders read differently per kind of place (a bar's "Setting" runs dive -> upscale, a
// café's runs grab & go -> sit & stay), so they follow the selected type chip.
// With several types selected the sliders follow the first one (in chip order).
const vibeCategory = () => Object.keys(CATEGORY_META).find((c) => state.categories.has(c)) || "restaurant";
const inSelectedTypes = (r) => !state.categories.size || r.categories.some((c) => state.categories.has(c));

function toggleVibePanel(force) {
  state.vibeOpen = force != null ? force : !state.vibeOpen;
  document.getElementById("vibe-panel").classList.toggle("open", state.vibeOpen);
  const banner = document.getElementById("pill-vibe");
  banner.classList.toggle("open", state.vibeOpen);
  banner.setAttribute("aria-expanded", state.vibeOpen);
  banner.classList.remove("nudge"); // the one-time attention nudge is done once they open it
}
document.getElementById("pill-vibe").addEventListener("click", () => toggleVibePanel());

function setMorePanel(open) {
  state.moreOpen = open;
  document.getElementById("vibe-more").classList.toggle("open", open);
  document.getElementById("vibe-more-toggle").classList.toggle("open", open);
  document.getElementById("vibe-more-toggle").setAttribute("aria-expanded", open);
}
document.getElementById("vibe-more-toggle").addEventListener("click", () => setMorePanel(!state.moreOpen));

function vibeRows(keys) {
  const cat = vibeCategory();
  return Ranking.dimsFor(cat).filter((d) => keys.includes(d.key))
    .map((d) => Sliders.rowHTML(d, { value: state.targets[d.key] ?? 0.5, active: d.key in state.targets, category: cat })).join("");
}

function onVibeSlide(key, v) {
  state.targets[key] = v;
  state.occasion = null;
  document.querySelectorAll("#occasion-chips .chip").forEach((c) => c.classList.remove("active"));
  afterVibeChange();
}

function renderVibePanel() {
  const cat = vibeCategory();
  document.getElementById("occasion-chips").innerHTML = Object.entries(Ranking.occasionsFor(cat))
    .map(([key, o]) => `<button class="chip ${state.occasion === key ? "active" : ""}" data-occasion="${key}">${o.label}</button>`).join("");
  document.getElementById("vibe-sliders").innerHTML = vibeRows(Ranking.CORE_KEYS);
  document.getElementById("vibe-more-sliders").innerHTML = vibeRows(Ranking.MORE_KEYS);
  updateMoreSummary();
  renderCuisineChips();

  document.querySelectorAll("#occasion-chips .chip").forEach((chip) =>
    chip.addEventListener("click", () => {
      const key = chip.dataset.occasion;
      const same = state.occasion === key;
      state.targets = same ? {} : { ...Ranking.occasionsFor(cat)[key].targets };
      state.occasion = same ? null : key;
      // If a shortcut moved one of the optional sliders, show it.
      if (Object.keys(state.targets).some((k) => Ranking.MORE_KEYS.includes(k))) setMorePanel(true);
      syncVibeUI();
      afterVibeChange();
    }));
  Sliders.wire(document.getElementById("vibe-sliders"), onVibeSlide);
  Sliders.wire(document.getElementById("vibe-more-sliders"), onVibeSlide);
}

// While the optional section is closed, say what is set in it.
function updateMoreSummary() {
  const set = Ranking.MORE_KEYS.filter((k) => k in state.targets);
  const el = document.getElementById("vibe-more-summary");
  const dims = Ranking.dimsFor(vibeCategory());
  el.textContent = set.length
    ? set.map((k) => Ranking.describe(k, state.targets[k], vibeCategory())).join(" · ")
    : dims.filter((d) => Ranking.MORE_KEYS.includes(d.key)).map((d) => d.label).join(" · ");
}

// Push `state.targets` into the slider rows (after an occasion shortcut or a reset).
function syncVibeUI() {
  document.querySelectorAll("#vibe-sliders .slider-row, #vibe-more-sliders .slider-row").forEach((row) => {
    const key = row.dataset.key;
    key in state.targets ? Sliders.set(row, state.targets[key]) : Sliders.clear(row);
  });
  document.querySelectorAll("#occasion-chips .chip").forEach((c) => c.classList.toggle("active", c.dataset.occasion === state.occasion));
  updateMoreSummary();
}

// Keywords: cuisines for restaurants, drink words for bars, treat words for cafés.
function renderCuisineChips() {
  const pool = RESTAURANTS.filter(inSelectedTypes);
  const counts = {};
  pool.forEach((r) => r.keywords.forEach((k) => (counts[k] = (counts[k] || 0) + 1)));
  let words = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  if (!state.categories.size) words = words.slice(0, 14); // across everything, just the most common
  for (const k of [...state.cuisines]) if (!words.includes(k)) state.cuisines.delete(k);
  document.getElementById("cuisine-title").textContent = KEYWORD_SECTION[state.categories.size === 1 ? vibeCategory() : "all"].title;
  const el = document.getElementById("cuisine-chips");
  el.innerHTML = words.map((k) => `<button class="chip ${state.cuisines.has(k) ? "active" : ""}" data-family="${k}">${k}</button>`).join("");
  el.querySelectorAll(".chip").forEach((chip) =>
    chip.addEventListener("click", () => {
      const k = chip.dataset.family;
      state.cuisines.has(k) ? state.cuisines.delete(k) : state.cuisines.add(k);
      chip.classList.toggle("active");
      afterVibeChange();
    }));
}

function afterVibeChange() {
  const hasTargets = Object.keys(state.targets).length > 0;
  if (hasTargets && state.sort === "score") state.sort = "match"; // best match first once you start sliding
  if (!hasTargets && state.sort === "match") state.sort = "score";
  setSortPill();
  const n = Object.keys(state.targets).length + state.cuisines.size;
  const banner = document.getElementById("pill-vibe");
  banner.classList.toggle("active", n > 0);
  document.getElementById("feel-badge").textContent = n ? `${n} active` : "";
  document.getElementById("feel-sub").textContent = n ? "Tap to adjust sliders & keywords" : FEEL_HINT[vibeCategory()];
  updateMoreSummary();
  renderResults();
}

const FEEL_HINT = {
  restaurant: "Slide for formality, price & atmosphere",
  bar: "Slide for setting, price & noise level",
  cafe: "Slide for setting, price & atmosphere",
};

document.getElementById("vibe-reset").addEventListener("click", () => {
  state.targets = {};
  state.occasion = null;
  state.cuisines.clear();
  setMorePanel(false);
  syncVibeUI();
  renderCuisineChips();
  afterVibeChange();
});

// Home's "Find by feel" chip jumps straight to the open panel.
function openFeelFromHome() {
  showScreen("search");
  toggleVibePanel(true);
  document.getElementById("screen-search").scrollTop = 0;
}

// ===================== Search: score mode / view / text =====================
function setRatingMode(mode) {
  state.ratingMode = mode;
  document.querySelectorAll("#rating-toggle button").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  renderResults();
  renderFeedMarkers();
}
document.querySelectorAll("#rating-toggle button").forEach((btn) => btn.addEventListener("click", () => setRatingMode(btn.dataset.mode)));

document.getElementById("search-input").addEventListener("input", (e) => {
  state.query = e.target.value.trim().toLowerCase();
  renderResults();
});

document.getElementById("btn-view-list").addEventListener("click", () => setView("list"));
document.getElementById("btn-view-map").addEventListener("click", () => setView("map"));
function setView(view) {
  state.view = view;
  document.getElementById("btn-view-list").classList.toggle("active", view === "list");
  document.getElementById("btn-view-map").classList.toggle("active", view === "map");
  document.getElementById("rest-list").style.display = view === "list" ? "flex" : "none";
  document.getElementById("map-container").style.display = view === "map" ? "block" : "none";
  if (view === "map") renderSearchMap(getFilteredResults());
}

// ===================== Search: filtering / sorting =====================
function getFilteredResults() {
  let results = RESTAURANTS.slice();
  results = results.filter(inSelectedTypes);
  if (state.query) {
    results = results.filter((r) =>
      (r.name + " " + r.cuisine.join(" ") + " " + r.keywords.join(" ") + " " + r.neighborhood + " " + r.tags.join(" ")).toLowerCase().includes(state.query));
  }
  if (state.openOnly) results = results.filter((r) => r.openNow);
  if (state.cuisines.size) results = results.filter((r) => r.keywords.some((k) => state.cuisines.has(k)));

  // Sliders: how close is each place's crowd profile (everyone's votes) to what you slid to?
  const keys = Object.keys(state.targets);
  results = results.map((r) => ({
    ...r,
    _distance: distanceFor(r),
    _match: keys.length ? Ranking.matchPct(Ranking.distance(r.profile, state.targets, keys)) : null,
  }));
  if (keys.length) results = results.filter((r) => r._match >= Ranking.MIN_MATCH);

  const by = {
    match: (a, b) => b._match - a._match || b.score - a.score,
    score: (a, b) => (getDisplayScore(b) ?? -1) - (getDisplayScore(a) ?? -1),
    trending: (a, b) => b.recCount - a.recCount,
    name: (a, b) => a.name.localeCompare(b.name),
    distance: (a, b) => a._distance - b._distance,
  };
  results.sort(by[state.sort === "match" && !keys.length ? "score" : state.sort] || by.score);
  return results;
}

function renderResults() {
  const results = getFilteredResults();
  const keys = Object.keys(state.targets);
  const note = keys.length ? " that match your feel" : "";
  document.getElementById("results-count").textContent = `${results.length} spot${results.length === 1 ? "" : "s"}${note} near ${state.location.name}`;

  const list = document.getElementById("rest-list");
  if (!results.length) {
    list.innerHTML = `<div class="empty-state">Nothing matches.<br/>${keys.length ? "Try loosening a slider or clearing a cuisine." : "Try clearing a filter or searching something else."}</div>`;
  } else {
    list.innerHTML = results.map(renderCard).join("");
    wireCards(list);
  }
  if (state.view === "map") renderSearchMap(results);
}

function wireCards(container) {
  container.querySelectorAll(".rest-card[data-id]").forEach((card) => card.addEventListener("click", () => openDetail(Number(card.dataset.id))));
}

function renderCard(r, i = 0) {
  const friendNote = r.friendRecs && r.friendRecs.length
    ? `<div class="rest-friend-rec">${r.friendRecs[0].name}${r.friendRecs.length > 1 ? ` +${r.friendRecs.length - 1}` : ""} ranked this</div>` : "";
  const mine = Store.my(r.id);
  return `
    <div class="rest-card" data-id="${r.id}" style="--i:${Math.min(i, 8)}">
      <img src="${r.image}" alt="${r.name}" loading="lazy" onerror="this.onerror=null;this.src=fallbackImage('${r.category}')" />
      <div class="rest-card-body">
        <div class="rest-card-top">
          <div class="rest-name">${r.name}${r.categories.length > 1 ? `<span class="type-badge">${r.categories.map((c) => CATEGORY_ONE[c]).join(" + ")}</span>` : ""}</div>
          ${scoreBadgeHTML(r, "score-badge")}
        </div>
        <div class="rest-meta-row">
          <div class="rest-meta">${"$".repeat(r.price)} · ${r.cuisine.join(", ")} · ${r.neighborhood}</div>
          <div class="rest-distance">${formatDistance(r._distance)}</div>
        </div>
        <div class="rest-tags">
          <span class="rt-open"><span class="${r.openNow ? "open-dot" : "closed-dot"}">●</span> ${r.openNow ? `Open until ${r.closesAt}` : "Closed now"}</span>
          ${r._match != null ? `<span class="match-chip">${r._match}% match</span>` : ""}
          ${mine ? `<span class="been-chip">✓ Ranked</span>` : ""}
        </div>
        ${friendNote}
      </div>
    </div>`;
}

// ===================== Search map (Leaflet) =====================
function renderSearchMap(results) {
  const container = document.getElementById("map-container");
  if (!searchMap) {
    searchMap = L.map(container, { zoomControl: false }).setView([state.location.lat, state.location.lng], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap contributors", maxZoom: 19 }).addTo(searchMap);
    L.control.zoom({ position: "bottomright" }).addTo(searchMap);
    setupZoomLabelToggle(searchMap, container);
  }
  searchMarkers.forEach((m) => searchMap.removeLayer(m));
  searchMarkers = [];
  results.forEach((r) => {
    const val = getDisplayScore(r);
    const icon = L.divIcon({
      className: "",
      html: `<div class="map-pin-label"><span class="dot" style="background:${PIN_COLORS[getScoreColor(val)]}">${val == null ? "–" : val.toFixed(1)}</span><span class="pin-name">${r.name}</span></div>`,
      iconSize: [0, 0], iconAnchor: [0, 0],
    });
    const marker = L.marker([r.lat, r.lng], { icon }).addTo(searchMap);
    marker.bindPopup(`<strong>${r.name}</strong><br/>${r.cuisine.join(", ")} · ${"$".repeat(r.price)} · ${formatDistance(r._distance)}`);
    marker.on("click", () => openDetail(r.id));
    searchMarkers.push(marker);
  });
  if (results.length) searchMap.fitBounds(L.latLngBounds(results.map((r) => [r.lat, r.lng])), { padding: [30, 30] });
  setTimeout(() => searchMap.invalidateSize(), 50);
}

// ===================== Detail screen =====================
const uniqueTags = (list) => list.filter((t, i) => list.findIndex((u) => u.toLowerCase() === t.toLowerCase()) === i);

function openDetail(id) {
  const r = Store.byId(id);
  if (!r) return;
  // Coming back from the rating flow must not make "rate" the back target.
  if (state.screen !== "rate" && state.screen !== "detail") state.previousScreen = state.screen;
  state.detailId = id;

  const photo = document.getElementById("detail-photo");
  photo.classList.remove("loaded");
  photo.onerror = () => { photo.onerror = null; photo.src = fallbackImage(r.category); };
  photo.src = r.image;
  document.getElementById("detail-name").textContent = r.name;
  const kinds = r.categories.length > 1 ? `${r.categories.map((c) => CATEGORY_ONE[c]).join(" + ")} · ` : "";
  document.getElementById("detail-meta").textContent = `${kinds}${r.cuisine.join(", ")} · ${"$".repeat(r.price)} · ${r.neighborhood}`;
  document.getElementById("detail-status").innerHTML =
    `<span class="${r.openNow ? "open-dot" : "closed-dot"}">●</span> ${r.openNow ? `Open until ${r.closesAt}` : "Closed now"} · ${formatDistance(distanceFor(r))}`;
  const scoreEl = document.getElementById("detail-score");
  const val = getDisplayScore(r);
  scoreEl.textContent = scoreText(val);
  scoreEl.className = `detail-score ${getScoreColor(val)}`;
  document.getElementById("detail-score-lbl").textContent = state.ratingMode === "friends" ? "Friends" : "Beli score";
  document.getElementById("detail-tags").innerHTML = uniqueTags([...r.tags, ...r.keywords]).map((t) => `<span class="detail-tag">${t}</span>`).join("");

  renderActionRow(r);
  renderFriendStrip(r);
  renderMyRating(r);
  renderProfileCard(r);
  renderDishes(r);
  renderMyPhotos(r);
  renderInfoCard(r);
  resetNotesSection();
  renderFriendReviews(r);
  renderCommunityReviews(r);

  showScreen("detail");
  document.getElementById("screen-detail").scrollTop = 0;
  setTimeout(() => renderDetailMap(r), 60);
}

// ---- Beli's row of round buttons: + (rank it), bookmark (want to try), send, directions ----
function renderActionRow(r) {
  const mine = Store.my(r.id);
  const rank = document.getElementById("btn-rank");
  rank.classList.toggle("ranked", !!mine);
  rank.innerHTML = mine ? `<span class="rank-score ${getScoreColor(mine.score)}">${mine.score.toFixed(1)}</span>` : Icons.plus;
  rank.setAttribute("aria-label", mine ? `Your score ${mine.score.toFixed(1)}. Re-rank` : "Rank this place");
  const save = document.getElementById("btn-save");
  const on = saved.has(r.id);
  save.classList.toggle("on", on);
  save.innerHTML = on ? Icons.bookmarkfill : Icons.bookmark;
}
document.getElementById("btn-rank").addEventListener("click", () => { if (state.detailId != null) startRating(state.detailId, { origin: "detail" }); });
document.getElementById("btn-save").addEventListener("click", () => {
  if (state.detailId == null) return;
  const on = toggleSaved(state.detailId);
  renderActionRow(Store.byId(state.detailId));
  const b = document.getElementById("btn-save");
  b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
  toast(on ? "Saved to your want-to-try list" : "Removed from want-to-try");
  renderFeed();
});
document.getElementById("btn-recommend").addEventListener("click", () => toast("Sent to your friends (pretend)"));
document.getElementById("detail-share").addEventListener("click", () => toast("Link copied (pretend)"));
document.getElementById("btn-directions").addEventListener("click", () => {
  const r = Store.byId(state.detailId);
  if (r) window.open(`https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lng}`, "_blank", "noopener");
});

// "Maya, Jordan and 2 others ranked this", with the friends' score, like Beli's friend row.
function renderFriendStrip(r) {
  const el = document.getElementById("detail-friend-strip");
  const friends = Store.friendRatingsFor(r.id);
  if (!friends.length) {
    el.innerHTML = `<span class="fs-text muted">None of your friends have ranked this yet</span>`;
    return;
  }
  const names = friends.map((f) => f.name);
  const text = names.length <= 2 ? names.join(" and ") : `${names[0]}, ${names[1]} and ${names.length - 2} other${names.length - 2 === 1 ? "" : "s"}`;
  el.innerHTML = `
    <div class="avatar-stack">${friends.slice(0, 3).map((f) => `<span class="mini-avatar" style="background:${avatarColor(f.name)}">${initials(f.name)}</span>`).join("")}</div>
    <span class="fs-text"><b>${text}</b> ranked this</span>
    ${r.friendsScore != null ? `<span class="fs-score ${getScoreColor(r.friendsScore)}">${r.friendsScore.toFixed(1)}</span>` : ""}`;
}

// ---- Details: address, hours, what it is (the map follows) ----
function renderInfoCard(r) {
  const rows = [
    ["pin", r.address],
    ["clock", r.openNow ? `Open now · closes ${r.closesAt}` : "Closed now"],
    ["tag", `${"$".repeat(r.price)} · ${r.cuisine.join(", ")}`],
  ];
  const el = document.getElementById("detail-info");
  el.innerHTML = rows.map(([icon, text]) => `<div class="info-row"><span class="info-icon" data-icon="${icon}"></span><span>${text}</span></div>`).join("");
  Icons.hydrate(el);
}

// ---- How diners describe it: the crowd profile, derived from every user's slider votes ----
function renderProfileCard(r) {
  const mine = Store.my(r.id);
  document.getElementById("detail-profile").innerHTML = Ranking.dimsFor(r.category).map((d) => `
    <div class="pf-row">
      <div class="pf-head"><span class="pf-name">${d.label}</span><span class="pf-word">${Ranking.describe(d.key, r.profile[d.key], r.category)}</span></div>
      <div class="pf-track">
        <span class="pf-dot" style="left:${(r.profile[d.key] * 100).toFixed(1)}%"></span>
        ${mine ? `<span class="pf-mine" title="Your vote" style="left:${(mine.vec[d.key] * 100).toFixed(1)}%"></span>` : ""}
      </div>
      <div class="pf-ends"><span>${d.low}</span><span>${d.high}</span></div>
    </div>`).join("") + `<div class="pf-foot">Average of ${r.votes} diners' slider votes${mine ? ` · <span class="pf-legend"></span> your vote` : ""}</div>`;
}

// ---- Popular dishes ----
function getDishPhotos(r) {
  const shares = (x) => x.keywords.some((k) => r.keywords.includes(k));
  const sameFamily = RESTAURANTS.filter((x) => x.id !== r.id && shares(x)).map((x) => x.image);
  const sameCategory = RESTAURANTS.filter((x) => x.id !== r.id && x.category === r.category && !shares(x)).map((x) => x.image);
  return Array.from(new Set([r.image, ...sameFamily, ...sameCategory])).slice(0, 5);
}

// Photos on a friend's review: only for places they liked, and only this place's own photo plus
// look-alikes from the same cuisine (never a beer shot on a bakery's page).
function getReviewPhotos(r) {
  const shares = (x) => x.keywords.some((k) => r.keywords.includes(k));
  return Array.from(new Set([r.image, ...RESTAURANTS.filter((x) => x.id !== r.id && shares(x)).map((x) => x.image)])).slice(0, 4);
}

function renderDishes(r) {
  document.getElementById("detail-dishes").innerHTML = getDishPhotos(r)
    .map((src) => `<img class="dish-photo" src="${src}" alt="Dish at ${r.name}" onerror="this.onerror=null;this.src=fallbackImage('${r.category}')" />`).join("");
}

// ---- Your photos: add more, or delete any of them (also after the rating was confirmed) ----
function renderMyPhotos(r) {
  const mine = Store.photosFor(r.id);
  const grid = document.getElementById("my-photos");
  grid.innerHTML = Photos.gridHTML(mine, "saved", { addTile: true });
  document.getElementById("notes-count").textContent = mine.length ? mine.length : "";
  document.getElementById("my-photos-hint").style.display = mine.length ? "" : "none";
  grid.querySelector(".photo-input").addEventListener("change", async (e) => {
    const added = await Photos.fromFiles(e.target.files);
    if (!added.length) return toast("Pick an image file");
    try { await Store.addPhotos(r.id, added.map((p) => p.dataUrl)); }
    catch (err) { toast("Couldn't save: " + err.message); }
    if (state.detailId === r.id) renderMyPhotos(r);
  });
  grid.querySelectorAll(".photo-x[data-saved]").forEach((x) => x.addEventListener("click", () => {
    const undo = Store.removePhotoWithUndo(Number(x.dataset.saved), () => state.detailId === r.id && renderMyPhotos(r));
    if (undo) toast("Photo deleted", { label: "Undo", onClick: undo.undo });
  }));
}

function resetNotesSection() {
  const has = state.detailId != null && Store.photosFor(state.detailId).length > 0;
  document.getElementById("notes-body").classList.toggle("open", has);
  document.getElementById("notes-chev").classList.toggle("open", has);
}
document.getElementById("notes-toggle").addEventListener("click", () => {
  document.getElementById("notes-body").classList.toggle("open");
  document.getElementById("notes-chev").classList.toggle("open");
});

// ---- What your friends think (their rankings, from the database) ----
function renderFriendReviews(r) {
  const el = document.getElementById("detail-friends");
  const friends = Store.friendRatingsFor(r.id).sort((a, b) => b.createdAt - a.createdAt);
  if (!friends.length) {
    el.innerHTML = `<div class="empty-state" style="padding:24px 0;">No friends have ranked this yet.</div>`;
    return;
  }
  const reviewPhotos = getReviewPhotos(r);
  el.innerHTML = friends.map((f, i) => {
    const seed = seedFromString(r.name + f.name);
    // Photos only on positive reviews, and a different slice for each friend.
    const photos = f.score >= 6.8 ? [0, 1, 2].map((k) => reviewPhotos[(i + k) % reviewPhotos.length]).filter((p, k, arr) => arr.indexOf(p) === k) : [];
    const grid = photos.length
      ? `<div class="review-photo-grid">${photos.map((p, pi) => `<div class="photo-cell"><img src="${p}" alt="" onerror="this.onerror=null;this.src=fallbackImage('${r.category}')" />${pi === photos.length - 1 && photos.length > 2 ? `<div class="photo-more-overlay">+${1 + (seed % 3)}</div>` : ""}</div>`).join("")}</div>` : "";
    return `
      <div class="review-card">
        <div class="review-header">
          <div class="avatar" style="background:${avatarColor(f.name)}">${initials(f.name)}</div>
          <div class="review-names"><div class="fname">${f.name}</div><div class="handle">${f.handle}</div></div>
          <div class="review-score-badge ${getScoreColor(f.score)}">${f.score.toFixed(1)}</div>
        </div>
        ${grid}
        ${f.note ? `<div class="review-note"><span class="label">Notes:</span> ${f.note}</div>` : ""}
        <div class="review-footer"><span class="reaction">❤️ ${1 + (seed % 18)}</span><span class="reaction">💬</span><span>${timeAgoFromUnix(f.createdAt)}</span></div>
      </div>`;
  }).join("");
}

// ---- What other Beli users think ----
function renderCommunityReviews(r) {
  const reviews = Store.communityRatingsFor(r.id).sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
  document.getElementById("detail-community").innerHTML = reviews.length ? reviews.map((rev) => `
    <div class="community-card">
      <div class="community-avatar" style="background:${avatarColor(rev.user.name)}">${initials(rev.user.name)}</div>
      <div class="community-body">
        <div class="community-top">
          <div><span class="fname">${rev.user.name}</span><span class="handle">${rev.user.handle}</span></div>
          <div class="review-score-badge sm ${getScoreColor(rev.score)}">${rev.score.toFixed(1)}</div>
        </div>
        <div class="community-note">${rev.note || "Ranked this place."}</div>
        <div class="community-footer"><span>❤️ ${1 + (seedFromString(rev.user.name + r.name) % 24)}</span><span>${timeAgoFromUnix(rev.createdAt)}</span></div>
      </div>
    </div>`).join("") : `<div class="empty-state" style="padding:24px 0;">No one else has ranked this yet.</div>`;
}

function renderDetailMap(r) {
  const container = document.getElementById("detail-map");
  if (detailMap) { detailMap.remove(); detailMap = null; }
  detailMap = L.map(container, { zoomControl: false }).setView([r.lat, r.lng], 15);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap contributors", maxZoom: 19 }).addTo(detailMap);
  L.control.zoom({ position: "bottomright" }).addTo(detailMap);
  const val = getDisplayScore(r);
  const icon = L.divIcon({
    className: "",
    html: `<div class="map-pin-score" style="background:${PIN_COLORS[getScoreColor(val)]}">${val == null ? "–" : val.toFixed(1)}</div>`,
    iconSize: [32, 32], iconAnchor: [16, 16],
  });
  L.marker([r.lat, r.lng], { icon }).addTo(detailMap);
  setTimeout(() => detailMap.invalidateSize(), 50);
}

// ===================== Leaderboard / Profile =====================
function renderLeaderboard() {
  const friends = Store.users.filter((u) => u.isFriend).sort((a, b) => b.matchPct - a.matchPct);
  document.getElementById("leaderboard-content").innerHTML = friends.map((f, i) => `
    <div class="leader-row" style="--i:${i}">
      <div class="leader-rank">${i + 1}</div>
      <div class="avatar" style="background:${avatarColor(f.name)}">${initials(f.name)}</div>
      <div class="leader-info"><div class="fname">${f.name}</div><div class="handle">${f.handle}</div></div>
      <div class="match-pct">${f.matchPct}% match</div>
    </div>`).join("");
}

function updateProfileStats() {
  document.getElementById("stat-ranked").textContent = Store.myCount();
  document.getElementById("stat-friends").textContent = Store.users.filter((u) => u.isFriend).length;
  document.getElementById("stat-votes").textContent = Store.rows.length;
}

// ===================== Clock =====================
function updateClock() {
  const now = new Date();
  let h = now.getHours() % 12;
  if (h === 0) h = 12;
  document.getElementById("clock").textContent = `${h}:${now.getMinutes().toString().padStart(2, "0")}`;
}

// ===================== Boot =====================
async function boot() {
  Icons.hydrate();
  updateClock();
  setInterval(updateClock, 30000);
  const msg = document.getElementById("boot-msg");

  if (location.protocol === "file:") {
    msg.innerHTML = `This prototype now has a database, so it needs its server.<br/>Run <code>python3 server.py</code> and open <b>http://localhost:8765</b>`;
    return;
  }
  try {
    await Store.load();
  } catch (e) {
    msg.innerHTML = `Couldn't reach the database (${e.message}).<br/>Start it with <code>python3 server.py</code>.`;
    return;
  }

  locationInput.value = state.location.name;
  renderCategoryRow();
  renderVibePanel();
  afterVibeChange();
  renderResults();
  renderFeed();
  renderLists();
  renderLeaderboard();
  updateProfileStats();
  renderFeedMap();
  Icons.hydrate();
  renderQuickChips();
  setSheet("peek", false);

  const bootEl = document.getElementById("boot");
  bootEl.classList.add("done");
  setTimeout(() => bootEl.remove(), 600);
}
boot();
