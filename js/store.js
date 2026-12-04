/*
  Client-side data store. Loads the raw rows from the database (via api.js) and
  DERIVES everything else from them with Ranking:

    - each user's scores        (from their ordered lists + slider votes)
    - each restaurant's profile (the average of ALL users' slider votes)
    - the general score         (everyone's scores, shrunk toward a baseline)
    - friends' score / rec      (friends' scores only)

  Nothing derived is stored in the database. Writes go to the server and are
  applied locally first, so the UI never waits on the network.
*/
let RESTAURANTS = []; // enriched restaurant objects, filled by Store.load()

const Store = {
  meId: null,
  users: [],
  rows: [], // every rating row, all users
  feedPosts: [],
  featuredLists: [],
  _byId: new Map(),
  _scores: new Map(), // userId -> { restaurantId -> score info }
  _votes: new Map(), // restaurantId -> [vote vec]
  _byRestaurant: new Map(), // restaurantId -> [rating rows]

  async load() {
    const data = await api.get("/api/bootstrap");
    this.meId = data.meId;
    this.users = data.users;
    this.feedPosts = data.feedPosts;
    this.featuredLists = data.featuredLists;
    RESTAURANTS = data.restaurants;
    this._byId = new Map(RESTAURANTS.map((r) => [r.id, r]));
    this.photos = data.photos || [];
    this.rows = data.ratings.map((x) => {
      const r = this._byId.get(x.restaurantId);
      return { ...x, category: r.category, categories: r.categories };
    });
    this.recompute();
  },

  user(id) {
    return this.users.find((u) => u.id === id);
  },
  byId(id) {
    return this._byId.get(id);
  },

  // ---------- derived data ----------
  recompute() {
    this._scores = new Map();
    this._byRestaurant = new Map();
    const perUser = new Map();
    for (const x of this.rows) {
      if (!perUser.has(x.userId)) perUser.set(x.userId, []);
      perUser.get(x.userId).push(x);
      if (!this._byRestaurant.has(x.restaurantId)) this._byRestaurant.set(x.restaurantId, []);
      this._byRestaurant.get(x.restaurantId).push(x);
    }
    for (const [uid, rows] of perUser) this._scores.set(uid, Ranking.computeUserScores(rows));

    for (const r of RESTAURANTS) {
      const rows = this._byRestaurant.get(r.id) || [];
      r.votes = rows.length;
      r.profile = Ranking.crowdProfile(r.base, rows.map((x) => x.vec));
      r.score = Ranking.generalScore(r.baseScore, rows.map((x) => this._scores.get(x.userId)[r.id].score));
      const friends = this.friendRatingsFor(r.id);
      r.friendRecs = friends.map((f) => ({ name: f.name, note: f.note }));
      r.friendsScore = friends.length ? Ranking.recScore(friends, r.score) : null;
    }
  },

  scoresFor(userId) {
    return this._scores.get(userId) || {};
  },

  // ---------- me ----------
  myRows() {
    return this.rows.filter((x) => x.userId === this.meId);
  },
  my(id) {
    const info = this.scoresFor(this.meId)[id];
    if (!info) return null;
    const row = this.rows.find((x) => x.userId === this.meId && x.restaurantId === id);
    return { ...info, vec: row.vec, position: row.position, note: row.note, createdAt: row.createdAt };
  },
  myCount() {
    return this.myRows().length;
  },
  myOrder(bucket) {
    return this.myRows().filter((x) => x.bucket === bucket).sort((a, b) => a.position - b.position).map((x) => x.restaurantId);
  },
  // Places the user could be compared against for this vote: same type, same
  // sentiment, similar sliders. { liked: [ids], fine: [ids], disliked: [ids] }
  pools(category, vec, excludeId) {
    const rows = this.myRows();
    const out = {};
    for (const b of Ranking.BUCKETS) out[b] = Ranking.similarIds(rows, b, category, vec, excludeId);
    return out;
  },
  // Ids of my places that share a neighbourhood with this one (used to validate drag-reorder).
  isSimilarMine(aId, bId) {
    const a = this.my(aId), b = this.my(bId);
    return !!(a && b && a.bucket === b.bucket && Ranking.sharesType(a.categories, b.categories) && Ranking.distance(a.vec, b.vec) <= Ranking.SIMILARITY_RADIUS);
  },

  // ---------- friends and community ----------
  friendRatingsFor(restaurantId) {
    return (this._byRestaurant.get(restaurantId) || [])
      .filter((x) => this.user(x.userId).isFriend)
      .map((x) => ({
        userId: x.userId, name: this.user(x.userId).name, handle: this.user(x.userId).handle,
        score: this._scores.get(x.userId)[restaurantId].score, note: x.note, createdAt: x.createdAt, weight: 1,
      }));
  },
  communityRatingsFor(restaurantId) {
    return (this._byRestaurant.get(restaurantId) || [])
      .filter((x) => !this.user(x.userId).isFriend && x.userId !== this.meId)
      .map((x) => ({
        user: this.user(x.userId), score: this._scores.get(x.userId)[restaurantId].score,
        note: x.note, createdAt: x.createdAt,
      }));
  },
  friendScoreOf(userId, restaurantId) {
    const s = this.scoresFor(userId)[restaurantId];
    return s ? s.score : null;
  },
  // Friends' recommendation (shrunk mean, general score as the prior); defined for every place.
  rec(r) {
    return Ranking.recScore(this.friendRatingsFor(r.id), r.score);
  },

  // ---------- photos ----------
  photosFor(restaurantId) {
    return this.photos.filter((p) => p.restaurantId === restaurantId);
  },
  // Upload photos (resized data URLs) and tie them to a place.
  async addPhotos(restaurantId, dataUrls) {
    for (const dataUrl of dataUrls) {
      const saved = await api.post("/api/photo", { dataUrl, restaurantId });
      this.photos.push({ id: saved.id, restaurantId, url: saved.url, createdAt: Math.floor(Date.now() / 1000) });
    }
  },
  // Deleting works any time, including after a rating was confirmed. The photo disappears at
  // once; the server delete waits a few seconds so the toast's Undo can still bring it back.
  removePhotoWithUndo(id, onChange, grace = 5000) {
    const photo = this.photos.find((p) => p.id === id);
    if (!photo) return null;
    this.photos = this.photos.filter((p) => p.id !== id);
    const timer = setTimeout(() => api.del(`/api/photo/${id}`).catch(() => {}), grace);
    onChange();
    return {
      undo: () => { clearTimeout(timer); this.photos.push(photo); this.photos.sort((a, b) => a.id - b.id); onChange(); },
    };
  },

  // ---------- writes ----------
  // Rate or re-rate a place. `order` = the new full list for `bucket`, including the place.
  async saveRating(restaurantId, bucket, vec, order) {
    const prev = this.rows.find((x) => x.userId === this.meId && x.restaurantId === restaurantId);
    const oldBucket = prev && prev.bucket;
    const note = prev ? prev.note : "";
    this.rows = this.rows.filter((x) => !(x.userId === this.meId && x.restaurantId === restaurantId));
    this.rows.push({
      userId: this.meId, restaurantId, bucket, position: order.indexOf(restaurantId), vec: { ...vec }, note,
      createdAt: Math.floor(Date.now() / 1000), category: this.byId(restaurantId).category, categories: this.byId(restaurantId).categories,
    });
    this._applyOrder(bucket, order);
    if (oldBucket && oldBucket !== bucket) this._applyOrder(oldBucket, this.myOrder(oldBucket));
    this.recompute();
    await api.put("/api/rating", { restaurantId, bucket, vec, order, note });
  },

  async removeRating(restaurantId) {
    const prev = this.rows.find((x) => x.userId === this.meId && x.restaurantId === restaurantId);
    if (!prev) return;
    this.rows = this.rows.filter((x) => x !== prev);
    this._applyOrder(prev.bucket, this.myOrder(prev.bucket));
    this.recompute();
    await api.del(`/api/rating/${restaurantId}`);
  },

  async saveOrder(bucket, order) {
    this._applyOrder(bucket, order);
    this.recompute();
    await api.put("/api/order", { bucket, order });
  },

  _applyOrder(bucket, order) {
    order.forEach((id, i) => {
      const row = this.rows.find((x) => x.userId === this.meId && x.restaurantId === id && x.bucket === bucket);
      if (row) row.position = i;
    });
  },

  async reset() {
    await api.post("/api/reset");
    await this.load();
  },
};
