// ===================== State =====================
const state = {
  screen: "feed",
  activeCategory: null, // null = all
  query: "",
  priceMax: null,
  openOnly: false,
  sort: "score", // score | distance | name
  view: "list", // list | map
  ratingMode: "general", // general | friends
  location: USER_LOCATION,
  previousScreen: "feed",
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
  const cls = getScoreColor(val);
  const text = val == null ? "N/A" : val.toFixed(1);
  return `<div class="${sizeClass} ${cls}">${text}</div>`;
}

function distanceFor(r) {
  return haversineMiles(state.location.lat, state.location.lng, r.lat, r.lng);
}

// Only reveal restaurant name labels on the map once zoomed in past this
// level — otherwise a full result set overlaps into unreadable text.
const PIN_LABEL_ZOOM_THRESHOLD = 15;
function setupZoomLabelToggle(map, containerEl) {
  const update = () => containerEl.classList.toggle("zoomed-in", map.getZoom() >= PIN_LABEL_ZOOM_THRESHOLD);
  map.on("zoomend", update);
  update();
}

// ===================== Navigation =====================
document.querySelectorAll(".nav-btn[data-screen]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.screen;
    if (target === "add") {
      alert("In the real app, this opens the flow to log a new restaurant visit.");
      return;
    }
    showScreen(target);
  });
});

document.getElementById("detail-back").addEventListener("click", () => {
  showScreen(state.previousScreen || "search");
});

function showScreen(name) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById(`screen-${name}`).classList.add("active");
  document.querySelectorAll(".nav-btn[data-screen]").forEach((b) => {
    b.classList.toggle("active", b.dataset.screen === name);
  });
  state.screen = name;

  if (name === "search" && state.view === "map") {
    setTimeout(() => searchMap && searchMap.invalidateSize(), 50);
  }
  if (name === "feed") {
    setTimeout(() => feedMap && feedMap.invalidateSize(), 50);
  }
}

// ===================== Location bar =====================
const locationInput = document.getElementById("location-input");
const locationSuggestions = document.getElementById("location-suggestions");

function renderLocationSuggestions(filterText) {
  const q = (filterText || "").toLowerCase();
  const matches = NEIGHBORHOODS.filter((n) => n.name.toLowerCase().includes(q));
  if (matches.length === 0) {
    locationSuggestions.innerHTML = `<div class="location-suggestion-item" style="color:var(--muted);cursor:default;">No matching areas</div>`;
  } else {
    locationSuggestions.innerHTML = matches
      .map((n) => `<div class="location-suggestion-item" data-name="${n.name}"><span class="pin">📍</span>${n.name}</div>`)
      .join("");
    locationSuggestions.querySelectorAll(".location-suggestion-item[data-name]").forEach((item) => {
      item.addEventListener("click", () => {
        const n = NEIGHBORHOODS.find((x) => x.name === item.dataset.name);
        selectLocation(n);
      });
    });
  }
  locationSuggestions.classList.add("open");
}

function selectLocation(n) {
  state.location = n;
  locationInput.value = n.name;
  locationSuggestions.classList.remove("open");
  renderResults();
}

locationInput.addEventListener("focus", () => renderLocationSuggestions(""));
locationInput.addEventListener("input", (e) => renderLocationSuggestions(e.target.value));
document.addEventListener("click", (e) => {
  if (!e.target.closest(".location-bar-wrap")) {
    locationSuggestions.classList.remove("open");
  }
});
locationInput.value = state.location.name;

// ===================== Category chips =====================
function renderCategoryRow() {
  const row = document.getElementById("category-row");
  const chips = [
    { key: null, label: "All", icon: "🍴" },
    ...Object.entries(CATEGORY_META).map(([key, meta]) => ({ key, label: meta.label, icon: meta.icon })),
  ];
  row.innerHTML = chips
    .map(
      (c) => `
      <div class="category-chip ${state.activeCategory === c.key ? "active" : ""}" data-key="${c.key ?? ""}">
        <div class="circle">${c.icon}</div>
        <div class="label">${c.label}</div>
      </div>`
    )
    .join("");

  row.querySelectorAll(".category-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const key = chip.dataset.key || null;
      state.activeCategory = key;
      renderCategoryRow();
      renderResults();
    });
  });
}

// ===================== Price / Sort dropdown menus =====================
const PRICE_OPTIONS = [
  { value: null, label: "Any price" },
  { value: 1, label: "$" },
  { value: 2, label: "$$ or less" },
  { value: 3, label: "$$$ or less" },
  { value: 4, label: "$$$$ or less" },
];
const SORT_OPTIONS = [
  { value: "score", label: "Top Rated" },
  { value: "distance", label: "Distance" },
  { value: "name", label: "A–Z" },
];

function positionDropdown(menu, pillEl) {
  const screenEl = document.getElementById("screen-search");
  const pillRect = pillEl.getBoundingClientRect();
  const screenRect = screenEl.getBoundingClientRect();
  menu.style.left = `${pillRect.left - screenRect.left + screenEl.scrollLeft}px`;
  menu.style.top = `${pillRect.bottom - screenRect.top + screenEl.scrollTop + 6}px`;
}

function buildDropdown(menuKey, options, currentValue, onSelect, pillEl) {
  const menu = document.querySelector(`.dropdown-menu[data-menu="${menuKey}"]`);
  menu.innerHTML = options
    .map(
      (opt) => `
      <div class="dropdown-option ${opt.value === currentValue ? "selected" : ""}" data-value="${opt.value}">
        ${opt.label} <span class="check">✓</span>
      </div>`
    )
    .join("");
  menu.querySelectorAll(".dropdown-option").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const raw = el.dataset.value;
      const val = raw === "null" ? null : options.find((o) => String(o.value) === raw).value;
      onSelect(val);
      closeAllDropdowns();
    });
  });
  return menu;
}

function closeAllDropdowns() {
  document.querySelectorAll(".dropdown-menu.open").forEach((m) => m.classList.remove("open"));
}

document.querySelectorAll(".filter-pill[data-filter]").forEach((pill) => {
  pill.addEventListener("click", (e) => {
    const type = pill.dataset.filter;
    if (type === "open") {
      state.openOnly = !state.openOnly;
      pill.classList.toggle("active", state.openOnly);
      renderResults();
      return;
    }
    e.stopPropagation();
    const menuKey = type;
    const wasOpen = document.querySelector(`.dropdown-menu[data-menu="${menuKey}"]`).classList.contains("open");
    closeAllDropdowns();
    if (wasOpen) return;

    if (type === "price") {
      const menu = buildDropdown("price", PRICE_OPTIONS, state.priceMax, (val) => {
        state.priceMax = val;
        const opt = PRICE_OPTIONS.find((o) => o.value === val);
        pill.innerHTML = `Price${val ? `: ${opt.label}` : ""} <span class="chev">▾</span>`;
        pill.classList.toggle("active", val !== null);
        renderResults();
      });
      positionDropdown(menu, pill);
      menu.classList.add("open");
    } else if (type === "sort") {
      const menu = buildDropdown("sort", SORT_OPTIONS, state.sort, (val) => {
        state.sort = val;
        const opt = SORT_OPTIONS.find((o) => o.value === val);
        pill.innerHTML = `Sort: ${opt.label} <span class="chev">▾</span>`;
        renderResults();
      });
      positionDropdown(menu, pill);
      menu.classList.add("open");
    }
  });
});

document.addEventListener("click", () => closeAllDropdowns());

// ===================== Rating toggle =====================
document.querySelectorAll("#rating-toggle button").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#rating-toggle button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.ratingMode = btn.dataset.mode;
    renderResults();
    renderFeedMarkers();
  });
});

// ===================== Search input =====================
document.getElementById("search-input").addEventListener("input", (e) => {
  state.query = e.target.value.trim().toLowerCase();
  renderResults();
});

// ===================== List / Map toggle =====================
document.getElementById("btn-view-list").addEventListener("click", () => setView("list"));
document.getElementById("btn-view-map").addEventListener("click", () => setView("map"));

function setView(view) {
  state.view = view;
  document.getElementById("btn-view-list").classList.toggle("active", view === "list");
  document.getElementById("btn-view-map").classList.toggle("active", view === "map");
  document.getElementById("rest-list").style.display = view === "list" ? "flex" : "none";
  document.getElementById("map-container").style.display = view === "map" ? "block" : "none";
  if (view === "map") {
    renderSearchMap(getFilteredResults());
  }
}

// ===================== Filtering / Sorting =====================
function getFilteredResults() {
  let results = RESTAURANTS.slice();

  if (state.activeCategory) {
    results = results.filter((r) => r.category === state.activeCategory);
  }
  if (state.query) {
    results = results.filter((r) => {
      const haystack = (
        r.name + " " + r.cuisine.join(" ") + " " + r.neighborhood + " " + r.tags.join(" ")
      ).toLowerCase();
      return haystack.includes(state.query);
    });
  }
  if (state.priceMax) {
    results = results.filter((r) => r.price <= state.priceMax);
  }
  if (state.openOnly) {
    results = results.filter((r) => r.openNow);
  }

  results = results.map((r) => ({ ...r, _distance: distanceFor(r) }));

  if (state.sort === "score") {
    results.sort((a, b) => (getDisplayScore(b) ?? -1) - (getDisplayScore(a) ?? -1));
  } else if (state.sort === "name") {
    results.sort((a, b) => a.name.localeCompare(b.name));
  } else if (state.sort === "distance") {
    results.sort((a, b) => a._distance - b._distance);
  }

  return results;
}

function renderResults() {
  const results = getFilteredResults();
  document.getElementById("results-count").textContent = `${results.length} spot${results.length === 1 ? "" : "s"} near ${state.location.name}`;

  const list = document.getElementById("rest-list");
  if (results.length === 0) {
    list.innerHTML = `<div class="empty-state">No restaurants match your filters.<br/>Try clearing a filter or searching something else.</div>`;
  } else {
    list.innerHTML = results.map(renderCard).join("");
    list.querySelectorAll(".rest-card").forEach((card) => {
      card.addEventListener("click", () => openDetail(Number(card.dataset.id)));
    });
  }

  if (state.view === "map") {
    renderSearchMap(results);
  }
}

function renderCard(r) {
  const dollar = "$".repeat(r.price);
  const friendNote = r.friendRecs && r.friendRecs.length
    ? `<div class="rest-friend-rec">👥 ${r.friendRecs[0].name}${r.friendRecs.length > 1 ? ` +${r.friendRecs.length - 1}` : ""} recommend${r.friendRecs.length === 1 ? "s" : ""} this</div>`
    : "";
  return `
    <div class="rest-card" data-id="${r.id}">
      <img src="${r.image}" alt="${r.name}" loading="lazy" onerror="this.onerror=null;this.src=fallbackImage('${r.category}')" />
      <div class="rest-card-body">
        <div class="rest-card-top">
          <div class="rest-name">${r.name}</div>
          ${scoreBadgeHTML(r, "score-badge")}
        </div>
        <div class="rest-meta-row">
          <div class="rest-meta">${dollar} · ${r.cuisine.join(", ")} · ${r.neighborhood}</div>
          <div class="rest-distance">${formatDistance(r._distance)}</div>
        </div>
        <div class="rest-tags"><span class="${r.openNow ? "open-dot" : "closed-dot"}">●</span> ${r.openNow ? `Open until ${r.closesAt}` : "Closed now"}</div>
        ${friendNote}
      </div>
    </div>`;
}

function fallbackImage(category) {
  const meta = CATEGORY_META[category] || { icon: "🍴" };
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='480' height='320'><rect width='100%' height='100%' fill='#e8e6df'/><text x='50%' y='52%' font-size='72' text-anchor='middle' dominant-baseline='middle'>${meta.icon}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// ===================== Search map (Leaflet) =====================
function renderSearchMap(results) {
  const container = document.getElementById("map-container");
  if (!searchMap) {
    searchMap = L.map(container, { zoomControl: false }).setView([state.location.lat, state.location.lng], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(searchMap);
    L.control.zoom({ position: "bottomright" }).addTo(searchMap);
    setupZoomLabelToggle(searchMap, container);
  }

  searchMarkers.forEach((m) => searchMap.removeLayer(m));
  searchMarkers = [];

  results.forEach((r) => {
    const val = getDisplayScore(r);
    const colorMap = { "score-green": "#2f8f5b", "score-yellow": "#d99a2b", "score-red": "#c8503f", "score-none": "#b7b3a8" };
    const color = colorMap[getScoreColor(val)];
    const icon = L.divIcon({
      className: "",
      html: `<div class="map-pin-label"><span class="dot" style="background:${color}">${val == null ? "–" : val.toFixed(1)}</span><span class="pin-name">${r.name}</span></div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    const marker = L.marker([r.lat, r.lng], { icon }).addTo(searchMap);
    marker.bindPopup(`<strong>${r.name}</strong><br/>${r.cuisine.join(", ")} · ${"$".repeat(r.price)} · ${formatDistance(r._distance)}`);
    marker.on("click", () => openDetail(r.id));
    searchMarkers.push(marker);
  });

  if (results.length) {
    const bounds = L.latLngBounds(results.map((r) => [r.lat, r.lng]));
    searchMap.fitBounds(bounds, { padding: [30, 30] });
  }
  setTimeout(() => searchMap.invalidateSize(), 50);
}

// ===================== Detail screen =====================
function openDetail(id) {
  const r = RESTAURANTS.find((x) => x.id === id);
  if (!r) return;
  state.previousScreen = state.screen;
  document.getElementById("detail-name").textContent = r.name;
  document.getElementById("detail-meta").textContent = `${"$".repeat(r.price)} · ${r.cuisine.join(", ")} · ${r.neighborhood} · ${formatDistance(distanceFor(r))}`;
  const scoreEl = document.getElementById("detail-score");
  const val = getDisplayScore(r);
  scoreEl.textContent = val == null ? "N/A" : val.toFixed(1);
  scoreEl.className = `detail-score ${getScoreColor(val)}`;
  document.getElementById("detail-tags").innerHTML = r.tags.map((t) => `<span class="detail-tag">${t}</span>`).join("");

  renderDishes(r);
  resetNotesSection();
  renderFriendReviews(r);
  renderCommunityReviews(r);

  showScreen("detail");
  setTimeout(() => renderDetailMap(r), 60);
}

// ---- Popular dishes ----
function getDishPhotos(r) {
  const sameCuisine = RESTAURANTS.filter((x) => x.id !== r.id && x.cuisine[0] === r.cuisine[0]).map((x) => x.image);
  const sameCategory = RESTAURANTS.filter((x) => x.id !== r.id && x.category === r.category && x.cuisine[0] !== r.cuisine[0]).map((x) => x.image);
  const pool = [r.image, ...sameCuisine, ...sameCategory];
  return Array.from(new Set(pool)).slice(0, 5);
}

function renderDishes(r) {
  const photos = getDishPhotos(r);
  document.getElementById("detail-dishes").innerHTML = photos
    .map((src) => `<img class="dish-photo" src="${src}" alt="Dish at ${r.name}" onerror="this.onerror=null;this.src=fallbackImage('${r.category}')" />`)
    .join("");
}

// ---- Your notes & photos (collapsible, empty state) ----
function resetNotesSection() {
  document.getElementById("notes-body").classList.remove("open");
  document.getElementById("notes-chev").classList.remove("open");
}
document.getElementById("notes-toggle").addEventListener("click", () => {
  document.getElementById("notes-body").classList.toggle("open");
  document.getElementById("notes-chev").classList.toggle("open");
});

// ---- What your friends think ----
function renderFriendReviews(r) {
  const el = document.getElementById("detail-friends");
  if (r.friendRecs.length === 0) {
    el.innerHTML = `<div class="empty-state" style="padding:24px 0;">No friends have reviewed this yet.</div>`;
    return;
  }
  const dishPhotos = getDishPhotos(r);
  el.innerHTML = r.friendRecs
    .map((f, i) => {
      const seed = seedFromString(r.name + f.name);
      const handle = (FRIENDS.find((x) => x.name === f.name) || {}).handle || `@${f.name.toLowerCase()}`;
      const score = r.friendsScore ?? r.score;
      const photos = [dishPhotos[i % dishPhotos.length], dishPhotos[(i + 1) % dishPhotos.length], dishPhotos[(i + 2) % dishPhotos.length], dishPhotos[(i + 3) % dishPhotos.length]].filter(Boolean);
      const likes = 1 + (seed % 18);
      const timeAgo = TIME_AGO_POOL[seed % TIME_AGO_POOL.length];
      const photoGrid = photos.length
        ? `<div class="review-photo-grid">${photos
            .map((p, pi) => `<div class="photo-cell"><img src="${p}" alt="" onerror="this.onerror=null;this.src=fallbackImage('${r.category}')" />${pi === photos.length - 1 && photos.length > 2 ? `<div class="photo-more-overlay">+${1 + (seed % 3)}</div>` : ""}</div>`)
            .join("")}</div>`
        : "";
      return `
      <div class="review-card">
        <div class="review-header">
          <div class="avatar">${f.name.slice(0, 2).toUpperCase()}</div>
          <div class="review-names">
            <div class="fname">${f.name}</div>
            <div class="handle">${handle}</div>
          </div>
          <div class="review-score-badge ${getScoreColor(score)}">${score == null ? "N/A" : score.toFixed(1)}</div>
        </div>
        ${photoGrid}
        ${f.note ? `<div class="review-note"><span class="label">Notes:</span> ${f.note}</div>` : ""}
        <div class="review-footer">
          <span class="reaction">❤️ ${likes}</span>
          <span class="reaction">💬</span>
          <span>${timeAgo}</span>
        </div>
      </div>`;
    })
    .join("");
}

// ---- What other Beli users think ----
function getCommunityReviews(r) {
  const seed = seedFromString(r.name);
  const reviews = [];
  for (let i = 0; i < 3; i++) {
    const user = COMMUNITY_USERS[(seed + i * 7) % COMMUNITY_USERS.length];
    const note = COMMUNITY_NOTES[(seed + i * 13) % COMMUNITY_NOTES.length];
    const timeAgo = TIME_AGO_POOL[(seed + i * 5) % TIME_AGO_POOL.length];
    const likes = 1 + ((seed + i * 3) % 24);
    const offset = (((seed + i * 11) % 7) - 3) / 10;
    const score = Math.max(1, Math.min(10, Math.round((r.score + offset) * 10) / 10));
    reviews.push({ user, note, timeAgo, likes, score });
  }
  return reviews;
}

function renderCommunityReviews(r) {
  const reviews = getCommunityReviews(r);
  document.getElementById("detail-community").innerHTML = reviews
    .map(
      (rev) => `
    <div class="community-card">
      <div class="community-avatar">${rev.user.name.split(" ").map((n) => n[0]).join("").toUpperCase()}</div>
      <div class="community-body">
        <div class="community-top">
          <div><span class="fname">${rev.user.name}</span><span class="handle">${rev.user.handle}</span></div>
          <div class="review-score-badge ${getScoreColor(rev.score)}" style="height:26px;min-width:26px;font-size:11.5px;">${rev.score.toFixed(1)}</div>
        </div>
        <div class="community-note">${rev.note}</div>
        <div class="community-footer"><span>❤️ ${rev.likes}</span><span>${rev.timeAgo}</span></div>
      </div>
    </div>`
    )
    .join("");
}

function renderDetailMap(r) {
  const container = document.getElementById("detail-map");
  if (detailMap) {
    detailMap.remove();
    detailMap = null;
  }
  detailMap = L.map(container, { zoomControl: false }).setView([r.lat, r.lng], 15);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 19,
  }).addTo(detailMap);
  L.control.zoom({ position: "bottomright" }).addTo(detailMap);
  const colorMap = { "score-green": "#2f8f5b", "score-yellow": "#d99a2b", "score-red": "#c8503f", "score-none": "#b7b3a8" };
  const val = getDisplayScore(r);
  const color = colorMap[getScoreColor(val)];
  const icon = L.divIcon({
    className: "",
    html: `<div class="map-pin-score" style="background:${color}">${val == null ? "–" : val.toFixed(1)}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
  L.marker([r.lat, r.lng], { icon }).addTo(detailMap).bindPopup(`<strong>${r.name}</strong>`).openPopup();
  setTimeout(() => detailMap.invalidateSize(), 50);
}

// ===================== Feed screen: map + bottom sheet =====================
function renderFeedMap() {
  const container = document.getElementById("feed-map");
  feedMap = L.map(container, { zoomControl: false }).setView([state.location.lat, state.location.lng], 14);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 19,
  }).addTo(feedMap);
  L.control.zoom({ position: "bottomright" }).addTo(feedMap);
  setupZoomLabelToggle(feedMap, container);

  const youIcon = L.divIcon({ className: "", html: `<div class="map-pin-you"></div>`, iconSize: [20, 20], iconAnchor: [10, 10] });
  L.marker([state.location.lat, state.location.lng], { icon: youIcon, zIndexOffset: 1000 }).addTo(feedMap).bindPopup("You are here");

  renderFeedMarkers();
}

function renderFeedMarkers() {
  if (!feedMap) return;
  feedMarkers.forEach((m) => feedMap.removeLayer(m));
  feedMarkers = [];

  const nearby = RESTAURANTS.map((r) => ({ ...r, _distance: distanceFor(r) }))
    .sort((a, b) => a._distance - b._distance)
    .slice(0, 14);

  const colorMap = { "score-green": "#2f8f5b", "score-yellow": "#d99a2b", "score-red": "#c8503f", "score-none": "#b7b3a8" };
  nearby.forEach((r) => {
    const val = getDisplayScore(r);
    const color = colorMap[getScoreColor(val)];
    const icon = L.divIcon({
      className: "",
      html: `<div class="map-pin-label"><span class="dot" style="background:${color}">${val == null ? "–" : val.toFixed(1)}</span><span class="pin-name">${r.name}</span></div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    const marker = L.marker([r.lat, r.lng], { icon }).addTo(feedMap);
    marker.on("click", () => openDetail(r.id));
    feedMarkers.push(marker);
  });
}

document.getElementById("recenter-btn").addEventListener("click", () => {
  if (feedMap) feedMap.setView([state.location.lat, state.location.lng], 14);
});

// ---- Draggable bottom sheet ----
const sheet = document.getElementById("bottom-sheet");
const handleArea = document.getElementById("sheet-handle-area");
const PEEK_OFFSET = 210; // px of sheet visible when collapsed
let sheetExpanded = false;
let dragStartY = 0;
let dragStartTranslate = 0;
let dragging = false;

function sheetHeight() {
  return sheet.getBoundingClientRect().height;
}
function setSheetTranslate(px, animate) {
  sheet.classList.toggle("dragging", !animate);
  const max = sheetHeight() - PEEK_OFFSET;
  const clamped = Math.min(Math.max(px, 0), max);
  sheet.style.transform = `translateY(${clamped}px)`;
}
function snapSheet() {
  const current = sheet.getBoundingClientRect().top;
  const containerTop = sheet.parentElement.getBoundingClientRect().top;
  const relTop = current - containerTop;
  const max = sheetHeight() - PEEK_OFFSET;
  sheetExpanded = relTop < max / 2;
  sheet.style.transform = sheetExpanded ? "translateY(0px)" : `translateY(${max}px)`;
}

handleArea.addEventListener("pointerdown", (e) => {
  dragging = true;
  dragStartY = e.clientY;
  const style = window.getComputedStyle(sheet);
  const matrix = new DOMMatrixReadOnly(style.transform);
  dragStartTranslate = matrix.m42;
  sheet.classList.add("dragging");
  handleArea.setPointerCapture(e.pointerId);
});
handleArea.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const dy = e.clientY - dragStartY;
  setSheetTranslate(dragStartTranslate + dy, false);
});
handleArea.addEventListener("pointerup", () => {
  dragging = false;
  sheet.classList.remove("dragging");
  snapSheet();
});

// ===================== Feed list content =====================
function renderFeed() {
  const feedItems = [
    { friend: FRIENDS[0], action: "ranked", restId: 1 },
    { friend: FRIENDS[2], action: "wants to try", restId: 33 },
    { friend: FRIENDS[3], action: "ranked", restId: 3 },
    { friend: FRIENDS[5], action: "ranked", restId: 27 },
    { friend: FRIENDS[7], action: "wants to try", restId: 28 },
  ];
  document.getElementById("sheet-subtitle").textContent = `near ${state.location.name}`;
  const html = feedItems
    .map((item) => {
      const r = RESTAURANTS.find((x) => x.id === item.restId);
      return `
      <div class="feed-item" data-id="${r.id}">
        <div class="feed-item-header">
          <div class="avatar">${item.friend.name.slice(0, 2).toUpperCase()}</div>
          <div>
            <div class="fname">${item.friend.name}</div>
            <div class="action">${item.action} a restaurant</div>
          </div>
        </div>
        <img src="${r.image}" alt="${r.name}" onerror="this.onerror=null;this.src=fallbackImage('${r.category}')" />
        <div class="feed-item-footer">
          <div class="rname">${r.name}</div>
          ${scoreBadgeHTML(r, "score-badge")}
        </div>
      </div>`;
    })
    .join("");
  const feedList = document.getElementById("feed-list");
  feedList.innerHTML = html;
  feedList.querySelectorAll(".feed-item").forEach((el) => {
    el.addEventListener("click", () => openDetail(Number(el.dataset.id)));
  });
}

// ===================== Lists / Leaderboard screen =====================
function renderLists(tab = "rankings") {
  const content = document.getElementById("lists-content");
  if (tab === "rankings") {
    const ranked = RESTAURANTS.map((r) => ({ ...r, _distance: distanceFor(r) }))
      .sort((a, b) => (getDisplayScore(b) ?? -1) - (getDisplayScore(a) ?? -1))
      .slice(0, 12);
    content.innerHTML = `<div class="rest-list" style="padding:0 16px;">${ranked.map(renderCard).join("")}</div>`;
    content.querySelectorAll(".rest-card").forEach((card) => {
      card.addEventListener("click", () => openDetail(Number(card.dataset.id)));
    });
  } else {
    const sorted = FRIENDS.slice().sort((a, b) => b.matchPct - a.matchPct);
    content.innerHTML = sorted
      .map(
        (f, i) => `
      <div class="leader-row">
        <div class="leader-rank">${i + 1}</div>
        <div class="avatar">${f.name.slice(0, 2).toUpperCase()}</div>
        <div class="leader-info">
          <div class="fname">${f.name}</div>
          <div class="handle">${f.handle}</div>
        </div>
        <div class="match-pct">${f.matchPct}% match</div>
      </div>`
      )
      .join("");
  }
}

document.querySelectorAll(".tab-row button[data-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-row button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    renderLists(btn.dataset.tab);
  });
});

// ===================== Clock =====================
function updateClock() {
  const now = new Date();
  let h = now.getHours() % 12;
  if (h === 0) h = 12;
  const m = now.getMinutes().toString().padStart(2, "0");
  document.getElementById("clock").textContent = `${h}:${m}`;
}

// ===================== Init =====================
renderCategoryRow();
renderResults();
renderFeed();
renderLists("rankings");
renderFeedMap();
updateClock();
setInterval(updateClock, 30000);
setSheetTranslate(sheetHeight() - PEEK_OFFSET, true);
