/*
  Rating flow UI + the "Your Lists" view.

  Flow:   (pick a place)  ->  sliders + sentiment  ->  comparisons  ->  result

  1. You describe the place with sliders (formality, price, atmosphere, dining style,
     menu). The tick on each slider shows where other diners put it. While you slide,
     each sentiment shows how many SIMILAR places you've ranked.
  2. You pick liked / fine / didn't like.
  3. You're compared only against those similar places (same type, same sentiment,
     close in slider space), with binary insertion. "Too different" drops an opponent;
     twice in one rating suggests adjusting the sliders.
  4. The place lands in your list, its score is derived, and your slider vote is
     folded into the restaurant's crowd profile.

  All maths is in ranking.js, all data in store.js. Nothing is written until the
  insertion finishes, so backing out mid-flow changes nothing.
*/

const BUCKET_META = {
  liked: { label: "I liked it", emoji: "😍", range: "6.8 – 10" },
  fine: { label: "It was fine", emoji: "😐", range: "3.4 – 6.7" },
  disliked: { label: "I didn't like it", emoji: "😕", range: "0 – 3.3" },
};
const BUCKET_SHORT = { liked: "Liked", fine: "Fine", disliked: "Didn't like" };
const CATEGORY_SHORT = { restaurant: "Restaurants", bar: "Bars", cafe: "Cafés & sweets" };

const rateFlow = {
  step: null, // pick | choose | compare | result
  place: null,
  origin: "feed",
  fromPick: false,
  vec: null, // the slider values being voted
  bucket: null,
  pool: [],
  ins: null,
  asked: 0,
  skips: 0,
  hintDismissed: false,
  result: null,
  photos: [], // chosen from the library, uploaded once the rating is confirmed: [{ key, dataUrl }]
};

const scoreText = (v) => (v == null ? "N/A" : v.toFixed(1));

// Short summary of a slider vote, e.g. "Casual sit-down · $$ · Relaxed".
function voteSummary(vec, category) {
  const d = (k) => Ranking.describe(k, vec[k], category);
  return [d("formality"), d("price").split(" ")[0], d("vibe")].join(" · ");
}

function placeMiniHTML(r) {
  return `
    <div class="rate-place">
      <img src="${r.image}" alt="" onerror="this.onerror=null;this.src=fallbackImage('${r.category}')" />
      <div class="rate-place-info">
        <div class="rest-name wrap">${r.name}</div>
        <div class="rest-meta">${"$".repeat(r.price)} · ${r.cuisine.join(", ")} · ${r.neighborhood}</div>
      </div>
    </div>`;
}

// ===================== Entry points =====================
function startRating(id, opts = {}) {
  const place = Store.byId(id);
  if (!place) return;
  const mine = Store.my(id);
  Object.assign(rateFlow, {
    step: "choose",
    place,
    origin: opts.origin || (state.screen === "rate" ? rateFlow.origin : state.screen),
    fromPick: !!opts.fromPick,
    // Start from your own earlier vote, else from what other diners say.
    vec: { ...(mine ? mine.vec : place.profile) },
    bucket: mine ? mine.bucket : null,
    pool: [], ins: null, asked: 0, skips: 0, hintDismissed: false, result: null,
    photos: opts.photos || [],
  });
  showScreen("rate");
  renderRate();
}

function startPicker(opts = {}) {
  Object.assign(rateFlow, {
    step: "pick", place: null, result: null,
    photos: opts.keepPhotos ? rateFlow.photos : [],
    photoFirst: !!opts.photoFirst,
    origin: state.screen === "rate" ? rateFlow.origin : state.screen,
  });
  showScreen("rate");
  renderRate();
}

function closeRating() {
  const { origin, place } = rateFlow;
  rateFlow.step = null;
  if (origin === "detail" && place) openDetail(place.id);
  else showScreen(origin && origin !== "rate" ? origin : "feed");
}

function rateBack() {
  const f = rateFlow;
  if (f.step === "compare") {
    f.step = "choose"; f.ins = null; f.bucket = null;
    renderRate();
  } else if (f.step === "choose" && f.fromPick) {
    startPicker({ keepPhotos: true });
  } else {
    closeRating();
  }
}

// ===================== Insertion driver =====================
function beginInsertion(bucket) {
  const f = rateFlow;
  f.bucket = bucket;
  f.pool = Store.pools(f.place.categories, f.vec, f.place.id)[bucket];
  f.ins = Ranking.startInsertion(f.pool);
  f.asked = 0; f.skips = 0; f.hintDismissed = false;
  advance();
}

function advance() {
  if (Ranking.nextOpponent(rateFlow.ins)) {
    rateFlow.step = "compare";
    renderRate();
  } else {
    finishInsertion();
  }
}

function answerComparison(choice) {
  const f = rateFlow;
  f.ins = Ranking.answer(f.ins, choice);
  if (choice === "skip") f.skips++; else f.asked++;
  advance();
}

function finishInsertion() {
  const f = rateFlow;
  const id = f.place.id;
  const prev = Store.my(id);
  const beforeScores = Store.scoresFor(Store.meId); // recompute() swaps in a fresh object, so this stays "before"
  const rowsBefore = Store.myRows();
  const oldSimilar = prev && prev.bucket !== f.bucket
    ? Ranking.similarIds(rowsBefore, prev.bucket, f.place.categories, prev.vec, id) : [];

  const order = Store.myOrder(f.bucket).filter((x) => x !== id);
  const newOrder = Ranking.insertId(order, id, Ranking.insertionIndex(order, f.ins));

  // Applies locally straight away; the network write continues in the background.
  Store.saveRating(id, f.bucket, f.vec, newOrder).catch((e) => {
    toast("Couldn't save: " + e.message);
    Store.load().then(refreshAfterRatingChange);
  });

  const similar = new Set(Ranking.similarIds(Store.myRows(), f.bucket, f.place.categories, f.vec, id));
  const rowsFor = (bucket, set, selfId) =>
    Store.myOrder(bucket).filter((x) => set.has(x) || x === selfId).map((x, i) => ({
      id: x, rank: i + 1, before: beforeScores[x] ? beforeScores[x].score : null, after: Store.my(x).score,
    }));
  const photoCount = f.photos.length;
  if (photoCount) {
    const pending = f.photos.map((p) => p.dataUrl);
    f.photos = [];
    Store.addPhotos(id, pending)
      .then(() => { if (state.detailId === id) renderMyPhotos(Store.byId(id)); })
      .catch((e) => toast("Couldn't save photos: " + e.message));
  }
  f.result = {
    photoCount,
    info: Store.my(id),
    rows: rowsFor(f.bucket, similar, id),
    oldRows: oldSimilar.length ? { bucket: prev.bucket, rows: rowsFor(prev.bucket, new Set(oldSimilar), null) } : null,
  };
  f.step = "result";
  refreshAfterRatingChange();
  renderRate();
}

function refreshAfterRatingChange() {
  renderLists();
  renderResults();
  renderFeed();
  updateProfileStats();
}

// ===================== Rendering =====================
function renderRate() {
  const f = rateFlow;
  const title = document.getElementById("rate-title");
  const body = document.getElementById("rate-body");
  document.getElementById("screen-rate").scrollTop = 0;
  body.classList.remove("step-in");
  void body.offsetWidth; // restart the entrance animation
  body.classList.add("step-in");

  if (f.step === "pick") {
    title.textContent = "Rate a place";
    body.innerHTML = pickHTML();
    wirePick();
  } else if (f.step === "choose") {
    title.textContent = Store.my(f.place.id) ? "Edit rating" : "Rate this place";
    body.innerHTML = chooseHTML();
    wireChoose();
  } else if (f.step === "compare") {
    title.textContent = "Which do you prefer?";
    body.innerHTML = compareHTML();
    wireCompare();
  } else if (f.step === "result") {
    title.textContent = "Ranked";
    body.innerHTML = resultHTML();
    wireResult();
  }
}

// ---------- Pick a place ----------
// Photos first: choose pictures from the library, then say which place they are from.
function pickRowsHTML(query) {
  const q = query.trim().toLowerCase();
  const withPhotos = rateFlow.photos.length > 0;
  const rows = RESTAURANTS.filter((r) => !q || (r.name + " " + r.cuisine.join(" ") + " " + r.neighborhood).toLowerCase().includes(q))
    .map((r) => ({ r, mine: Store.my(r.id) }))
    // With photos in hand you probably just left the place, so nearest first.
    .sort(withPhotos
      ? (a, b) => distanceFor(a.r) - distanceFor(b.r)
      : (a, b) => (a.mine ? 1 : 0) - (b.mine ? 1 : 0) || b.r.score - a.r.score);
  if (!rows.length) return `<div class="empty-state" style="padding:30px 0;">No places match.</div>`;
  return rows.map(({ r, mine }) => `
    <div class="pick-row" data-id="${r.id}">
      <img src="${r.image}" alt="" onerror="this.onerror=null;this.src=fallbackImage('${r.category}')" />
      <div class="pick-info">
        <div class="rest-name">${r.name}</div>
        <div class="rest-meta">${withPhotos ? `${formatDistance(distanceFor(r))} · ` : ""}${"$".repeat(r.price)} · ${r.cuisine.join(", ")} · ${r.neighborhood}</div>
      </div>
      ${mine ? `<div class="pick-rated"><div class="score-badge sm ${getScoreColor(mine.score)}">${scoreText(mine.score)}</div></div>` : `<span class="pick-go">Rank</span>`}
    </div>`).join("");
}

function pickPhotosHTML() {
  const ph = rateFlow.photos;
  if (!ph.length) {
    return `
      <label class="photo-drop ${rateFlow.photoFirst ? "pulse" : ""}">
        <input type="file" accept="image/*" multiple class="photo-input" />
        <span class="photo-drop-icon">📷</span>
        <span class="photo-drop-text"><b>Start from your photos</b><em>Pick pictures from your library, then choose the place</em></span>
      </label>`;
  }
  return `
    <div class="rate-label" style="margin-top:2px;">${ph.length} ${ph.length === 1 ? "photo" : "photos"} ready</div>
    <div class="photo-grid compact">${Photos.gridHTML(ph, "pending", { addTile: true })}</div>`;
}

function pickHTML() {
  const has = rateFlow.photos.length > 0;
  return `
    <div id="pick-photos">${pickPhotosHTML()}</div>
    <div class="rate-hint first" id="pick-hint">${has ? "Which place are these from? Nearest first." : "Where did you go? Pick a place to rank."}</div>
    <div class="search-bar" style="margin:12px 0;"><span data-icon="search"></span><input type="text" id="pick-input" placeholder="Search places you've been" autocomplete="off" /></div>
    <div id="pick-list">${pickRowsHTML("")}</div>`;
}

// Wires the file input and ✕ buttons inside `root`; calls `changed()` after the photo list changes.
function wirePendingPhotos(root, changed) {
  const input = root.querySelector(".photo-input");
  if (input) input.addEventListener("change", async () => {
    const added = await Photos.fromFiles(input.files);
    if (added.length < input.files.length) toast("Some files weren't photos and were skipped");
    rateFlow.photos.push(...added);
    changed();
  });
  root.querySelectorAll(".photo-x[data-pending]").forEach((x) => x.addEventListener("click", () => {
    rateFlow.photos = rateFlow.photos.filter((p) => p.key !== x.dataset.pending);
    changed();
  }));
}

function wirePick() {
  Icons.hydrate(document.getElementById("rate-body"));
  const list = document.getElementById("pick-list");
  const input = document.getElementById("pick-input");
  const wireRows = () => list.querySelectorAll(".pick-row").forEach((row) =>
    row.addEventListener("click", () => startRating(Number(row.dataset.id), { fromPick: true, origin: rateFlow.origin, photos: rateFlow.photos })));
  const refresh = () => {
    const box = document.getElementById("pick-photos");
    box.innerHTML = pickPhotosHTML();
    wirePendingPhotos(box, refresh);
    document.getElementById("pick-hint").textContent = rateFlow.photos.length
      ? "Which place are these from? Nearest first." : "Where did you go? Pick a place to rank.";
    list.innerHTML = pickRowsHTML(input.value);
    wireRows();
  };
  wirePendingPhotos(document.getElementById("pick-photos"), refresh);
  input.addEventListener("input", () => { list.innerHTML = pickRowsHTML(input.value); wireRows(); });
  wireRows();
}

// ---------- Step 1: sliders + sentiment ----------
function bucketButtonsHTML() {
  const f = rateFlow;
  const pools = Store.pools(f.place.categories, f.vec, f.place.id);
  return Ranking.BUCKETS.map((b) => {
    const n = pools[b].length, taps = Ranking.estimateComparisons(n), meta = BUCKET_META[b];
    const sub = n === 0
      ? "Nothing similar yet, no comparisons needed"
      : `${n} similar ${n === 1 ? "place" : "places"} · about ${taps} ${taps === 1 ? "tap" : "taps"}`;
    return `
      <button class="bucket-btn ${f.bucket === b ? "current" : ""}" data-bucket="${b}">
        <span class="bucket-emoji">${meta.emoji}</span>
        <span class="bucket-text"><span class="bucket-label">${meta.label}</span><span class="bucket-sub">${sub}</span></span>
        <span class="bucket-range">${meta.range}</span>
      </button>`;
  }).join("");
}

// "Close to: Found Kitchen 😍, Union Pizzeria 😍": which of your ranked places these sliders resemble.
function similarLineHTML() {
  const f = rateFlow;
  const pools = Store.pools(f.place.categories, f.vec, f.place.id);
  const items = Ranking.BUCKETS.flatMap((b) => pools[b].map((id) => ({ id, b })));
  if (!items.length) return `<span class="muted">Nothing you've ranked is close to this yet, so this will start its own neighbourhood.</span>`;
  const shown = items.slice(0, 3).map(({ id, b }) => `${Store.byId(id).name} ${BUCKET_META[b].emoji}`).join(", ");
  return `<span class="muted">Close to:</span> ${shown}${items.length > 3 ? ` <span class="muted">+${items.length - 3} more</span>` : ""}`;
}

// Slider rows for some of the five dimensions, labelled for this kind of place.
function rateRows(r, keys) {
  return Ranking.dimsFor(r.category).filter((d) => keys.includes(d.key))
    .map((d) => Sliders.rowHTML(d, { value: rateFlow.vec[d.key], crowd: r.profile[d.key], category: r.category })).join("");
}

// What the optional sliders currently say, shown while that section is closed.
function moreSummary() {
  const f = rateFlow;
  return Ranking.dimsFor(f.place.category).filter((d) => Ranking.MORE_KEYS.includes(d.key))
    .map((d) => Ranking.describe(d.key, f.vec[d.key], f.place.category)).join(" · ");
}

function chooseHTML() {
  const f = rateFlow;
  const r = f.place;
  const mine = Store.my(r.id);
  return `
    ${placeMiniHTML(r)}
    <div id="choose-photos">${choosePhotosHTML()}</div>
    ${mine ? `<div class="rate-current">Currently <b class="${getScoreColor(mine.score)}-text">${scoreText(mine.score)}</b> · ${Ranking.contextLine(mine)}</div>` : ""}

    <div class="rate-label">What's it like?</div>
    <div class="rate-hint">Slide to describe it. You'll only be compared with places you've ranked that feel similar.</div>
    <div class="slider-block" id="rate-sliders">
      ${rateRows(r, Ranking.CORE_KEYS)}
      <button class="more-toggle" id="more-toggle" aria-expanded="false">
        <span class="more-title">More details <em>optional</em></span>
        <span class="more-summary" id="more-summary">${moreSummary()}</span>
        <span class="more-chev" data-icon="chevdown"></span>
      </button>
      <div class="more-panel" id="more-panel"><div class="more-inner">${rateRows(r, Ranking.MORE_KEYS)}</div></div>
    </div>
    <div class="crowd-note"><span class="crowd-dot"></span>marks where ${r.votes} other ${r.votes === 1 ? "diner puts" : "diners put"} it</div>
    <div class="similar-line" id="similar-line">${similarLineHTML()}</div>

    <div class="rate-label">How was it?</div>
    <div class="bucket-list" id="bucket-list">${bucketButtonsHTML()}</div>`;
}

function choosePhotosHTML() {
  const ph = rateFlow.photos;
  if (!ph.length) return "";
  return `<div class="rate-photos"><div class="rate-label" style="margin-top:0;">${ph.length} ${ph.length === 1 ? "photo" : "photos"} will be added when you finish</div>
    <div class="photo-grid compact">${Photos.gridHTML(ph, "pending")}</div></div>`;
}

function wireBuckets() {
  document.querySelectorAll(".bucket-btn").forEach((btn) =>
    btn.addEventListener("click", () => beginInsertion(btn.dataset.bucket)));
}

function wireChoose() {
  Icons.hydrate(document.getElementById("rate-body"));
  const refreshPhotos = () => {
    const box = document.getElementById("choose-photos");
    box.innerHTML = choosePhotosHTML();
    wirePendingPhotos(box, refreshPhotos);
  };
  wirePendingPhotos(document.getElementById("choose-photos"), refreshPhotos);
  Sliders.wire(document.getElementById("rate-sliders"), (key, v) => {
    rateFlow.vec[key] = v;
    document.getElementById("more-summary").textContent = moreSummary();
    // Only the counts change while sliding, so the sliders themselves aren't re-rendered.
    document.getElementById("bucket-list").innerHTML = bucketButtonsHTML();
    document.getElementById("similar-line").innerHTML = similarLineHTML();
    wireBuckets();
  });
  const toggle = document.getElementById("more-toggle");
  toggle.addEventListener("click", () => {
    const open = document.getElementById("more-panel").classList.toggle("open");
    toggle.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", open);
  });
  wireBuckets();
}

// ---------- Step 2: comparisons ----------
function compareCardHTML(r, kind, extra) {
  return `
    <button class="compare-card ${kind}" data-choice="${kind}">
      <img src="${r.image}" alt="" onerror="this.onerror=null;this.src=fallbackImage('${r.category}')" />
      <div class="compare-info">
        <span class="compare-tag">${kind === "new" ? "Rating now" : "In your list"}</span>
        <span class="compare-name">${r.name}</span>
        <span class="compare-meta">${r.cuisine.join(", ")} · ${r.neighborhood}</span>
        ${extra || ""}
      </div>
    </button>`;
}

function compareHTML() {
  const f = rateFlow;
  const opp = Ranking.nextOpponent(f.ins);
  const other = Store.byId(opp.id);
  const mine = Store.my(opp.id);
  const taken = f.asked + f.skips;
  const total = taken + Ranking.estimateComparisons(f.ins.hi - f.ins.lo);
  const pct = Math.round((taken / Math.max(total, 1)) * 100);
  const showHint = f.skips >= 2 && !f.hintDismissed;
  return `
    <div class="compare-context"><span>${voteSummary(f.vec, f.place.category)}</span><span class="dot-sep">·</span><span>${BUCKET_SHORT[f.bucket]}</span></div>
    <div class="compare-progress"><div class="compare-progress-bar" style="width:${pct}%"></div></div>
    <div class="compare-count">Comparison ${taken + 1} of ${total <= 1 ? 1 : "about " + total}</div>
    <div class="compare-q">Which did you like more?</div>
    ${compareCardHTML(f.place, "new")}
    <div class="compare-vs">vs</div>
    ${compareCardHTML(other, "existing", mine ? `<span class="compare-score">Your score ${scoreText(mine.score)}</span>` : "")}
    <button class="link-btn" id="too-different">Too different to compare</button>
    ${showHint ? `
      <div class="hint-card">
        <div><b>Not that similar?</b> Try adjusting the sliders.</div>
        <div class="hint-actions">
          <button class="btn-mini primary" id="hint-adjust">Adjust sliders</button>
          <button class="btn-mini" id="hint-dismiss">Keep going</button>
        </div>
      </div>` : ""}`;
}

function wireCompare() {
  const f = rateFlow;
  document.querySelectorAll(".compare-card").forEach((card) =>
    card.addEventListener("click", () => {
      card.classList.add("picked");
      setTimeout(() => answerComparison(card.dataset.choice), 160);
    }));
  document.getElementById("too-different").addEventListener("click", () => answerComparison("skip"));
  const adjust = document.getElementById("hint-adjust");
  if (adjust) adjust.addEventListener("click", () => { f.step = "choose"; f.ins = null; f.bucket = null; renderRate(); });
  const dismiss = document.getElementById("hint-dismiss");
  if (dismiss) dismiss.addEventListener("click", () => { f.hintDismissed = true; renderRate(); });
}

// ---------- Step 3: result ----------
function resultRowsHTML(rows, highlightId) {
  return rows.map((row) => {
    const changed = row.before != null && row.before !== row.after;
    return `
      <div class="result-row ${row.id === highlightId ? "is-new" : ""}">
        <span class="rr-rank">#${row.rank}</span>
        <span class="rr-name">${Store.byId(row.id).name}${row.id === highlightId ? ` <em>just ranked</em>` : ""}</span>
        <span class="rr-score">${changed ? `<s>${row.before.toFixed(1)}</s>` : ""}<b class="${getScoreColor(row.after)}-text">${row.after.toFixed(1)}</b></span>
      </div>`;
  }).join("");
}

function profileChipsHTML(r) {
  return Ranking.dimsFor(r.category).map((d) => `<span class="chip static">${Ranking.describe(d.key, r.profile[d.key], r.category).split(" · ")[0]}</span>`).join("");
}

function resultHTML() {
  const f = rateFlow;
  const { info, rows, oldRows } = f.result;
  const r = f.place;
  const oldHTML = oldRows && oldRows.rows.length
    ? `<div class="rate-label">Also updated · similar places you ${BUCKET_SHORT[oldRows.bucket].toLowerCase()}</div>
       <div class="result-list">${resultRowsHTML(oldRows.rows, null)}</div>` : "";
  return `
    <div class="result-hero">
      <div class="score-xl ${getScoreColor(info.score)}"><span id="result-num">${info.score.toFixed(1)}</span></div>
      <div class="result-name">${r.name}</div>
      <div class="result-context">${Ranking.contextLine(info)}</div>
    </div>
    ${f.result.photoCount ? `<div class="result-photos">📷 ${f.result.photoCount} ${f.result.photoCount === 1 ? "photo" : "photos"} added to ${r.name}. You can delete them any time from the place's page.</div>` : ""}
    <div class="rate-label">Compared with similar places · ${BUCKET_SHORT[info.bucket]}</div>
    <div class="result-list">${resultRowsHTML(rows, r.id)}</div>
    ${rows.length > 1 ? `<div class="rate-hint">Other scores in this group shift slightly when a place is added.</div>` : ""}
    ${oldHTML}
    <div class="rate-label">How ${r.votes} ${r.votes === 1 ? "diner describes" : "diners describe"} it now</div>
    <div class="chip-wrap">${profileChipsHTML(r)}</div>
    <div class="rate-hint">Your slider vote is part of this average.</div>
    <div class="rate-actions">
      <button class="btn-primary" id="rate-done">Done</button>
      <button class="btn-secondary" id="rate-view-list">See my list</button>
    </div>`;
}

function wireResult() {
  animateNumber(document.getElementById("result-num"), rateFlow.result.info.score);
  document.getElementById("rate-done").addEventListener("click", closeRating);
  document.getElementById("rate-view-list").addEventListener("click", () => {
    state.listCategory = null;
    rateFlow.step = null;
    renderLists();
    showScreen("lists");
  });
}

// ===================== Detail page: your rating card =====================
function renderMyRating(r) {
  const el = document.getElementById("detail-my-rating");
  const mine = Store.my(r.id);
  renderActionRow(r);
  if (!mine) { el.innerHTML = ""; return; }
  el.innerHTML = `
    <div class="my-rating-card">
      <div class="my-rating-top">
        <div class="score-badge lg ${getScoreColor(mine.score)}">${mine.score.toFixed(1)}</div>
        <div class="my-rating-text">
          <div class="my-rating-title">Your rating</div>
          <div class="my-rating-context">${Ranking.contextLine(mine)}</div>
        </div>
      </div>
      <div class="my-rating-groupline">You described it as <b>${voteSummary(mine.vec, r.category)}</b></div>
      <div class="my-rating-actions">
        <button class="btn-mini" id="mr-change">Edit sliders &amp; re-rank</button>
        <button class="btn-mini danger" id="mr-remove">Remove</button>
      </div>
    </div>`;
  document.getElementById("mr-change").addEventListener("click", () => startRating(r.id, { origin: "detail" }));
  const remove = document.getElementById("mr-remove");
  remove.addEventListener("click", () => {
    if (remove.dataset.armed !== "1") {
      remove.dataset.armed = "1";
      remove.textContent = "Tap again to remove";
      return;
    }
    Store.removeRating(r.id).catch((e) => toast("Couldn't remove: " + e.message));
    refreshAfterRatingChange();
    renderMyRating(r);
    renderProfileCard(r);
  });
}

document.getElementById("rate-back").addEventListener("click", rateBack);
document.getElementById("lists-add-btn").addEventListener("click", () => startPicker());
document.getElementById("reset-ratings").addEventListener("click", async () => {
  await Store.reset();
  refreshAfterRatingChange();
  renderFeedMarkers();
  toast("Demo data restored");
});

// ===================== Your Lists =====================
let dragId = null;

function myListItems() {
  const scores = Store.scoresFor(Store.meId);
  return Store.myRows()
    .map((x) => ({ id: x.restaurantId, ...scores[x.restaurantId], vec: x.vec, createdAt: x.createdAt, r: Store.byId(x.restaurantId) }))
    // Highest score first; ties go to the bigger neighbourhood, then the most recent rating.
    .sort((a, b) => b.score - a.score || b.n - a.n || b.createdAt - a.createdAt);
}

function renderLists() {
  const container = document.getElementById("lists-content");
  const items = myListItems();
  const cats = Object.keys(CATEGORY_SHORT).filter((c) => items.some((x) => x.r.categories.includes(c)));
  if (state.listCategory && !cats.includes(state.listCategory)) state.listCategory = null;
  const shown = state.listCategory ? items.filter((x) => x.r.categories.includes(state.listCategory)) : items;
  const chips = [{ key: null, label: "All", count: items.length }, ...cats.map((c) => ({ key: c, label: CATEGORY_SHORT[c], count: items.filter((x) => x.r.categories.includes(c)).length }))];

  container.innerHTML = `
    <div class="mylist-top">
      <div class="mylist-count">${items.length} ${items.length === 1 ? "place" : "places"} ranked</div>
      <div class="mylist-actions">
        <button class="btn-mini" id="mylist-photos">📷 From photos</button>
        <button class="btn-mini primary" id="mylist-rate">＋ Rank a place</button>
      </div>
    </div>
    <div class="chip-scroll" id="list-chips">
      ${chips.map((c) => `<button class="chip ${state.listCategory === c.key ? "active" : ""}" data-cat="${c.key ?? ""}">${c.label}<span class="chip-count">${c.count}</span></button>`).join("")}
    </div>
    ${items.length > 1 ? `<div class="mylist-hint">Scores compare each place only with similar ones you've ranked. Drag a row onto a similar place to reorder them.</div>` : ""}
    <div class="mylist" id="mylist">
      ${shown.length ? shown.map((x, i) => myListRowHTML(x, i)).join("") : `<div class="empty-state" style="padding:40px 20px;">Nothing ranked yet.<br/>Tap “Rank a place” to start.</div>`}
    </div>`;

  document.getElementById("mylist-rate").addEventListener("click", () => startPicker());
  document.getElementById("mylist-photos").addEventListener("click", () => startPicker({ photoFirst: true }));
  container.querySelectorAll("#list-chips .chip").forEach((chip) =>
    chip.addEventListener("click", () => { state.listCategory = chip.dataset.cat || null; renderLists(); }));
  container.querySelectorAll(".mylist-row").forEach((row) => {
    row.addEventListener("click", () => openDetail(Number(row.dataset.id)));
    wireRowDrag(row, container);
  });
}

function myListRowHTML(x, i) {
  const r = x.r;
  return `
    <div class="mylist-row" data-id="${x.id}" draggable="true" style="--i:${Math.min(i, 8)}">
      <div class="mylist-rank">${i + 1}</div>
      <img src="${r.image}" alt="" onerror="this.onerror=null;this.src=fallbackImage('${r.category}')" />
      <div class="mylist-info">
        <div class="rest-name">${r.name}</div>
        <div class="rest-meta">${voteSummary(x.vec, r.category)}</div>
        <div class="mylist-context">${Ranking.contextLine(x)}</div>
      </div>
      <div class="score-badge ${getScoreColor(x.score)}">${x.score.toFixed(1)}</div>
    </div>`;
}

// Reordering only means something between SIMILAR places in the same sentiment list
// (that's all a score is measured against), so other drops are refused.
function wireRowDrag(row, container) {
  row.addEventListener("dragstart", (e) => {
    dragId = Number(row.dataset.id);
    row.classList.add("dragging-row");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(dragId));
  });
  row.addEventListener("dragend", () => {
    dragId = null;
    container.querySelectorAll(".mylist-row").forEach((r) => r.classList.remove("dragging-row", "drop-target"));
  });
  row.addEventListener("dragover", (e) => {
    const target = Number(row.dataset.id);
    if (dragId == null || dragId === target || !Store.isSimilarMine(dragId, target)) return;
    e.preventDefault();
    row.classList.add("drop-target");
  });
  row.addEventListener("dragleave", () => row.classList.remove("drop-target"));
  row.addEventListener("drop", (e) => {
    e.preventDefault();
    const target = Number(row.dataset.id);
    if (dragId == null || dragId === target || !Store.isSimilarMine(dragId, target)) return;
    const bucket = Store.my(target).bucket;
    const order = Store.myOrder(bucket);
    // The dragged place takes the target's slot; everything between shifts by one.
    const next = Ranking.insertId(order, dragId, order.indexOf(target));
    dragId = null;
    Store.saveOrder(bucket, next).catch((err) => toast("Couldn't save order: " + err.message));
    refreshAfterRatingChange();
  });
}
