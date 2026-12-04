/*
  Slider-based comparison ranking -> one global 0-10 score.

  Pure functions, no DOM. A classic script (the app is plain HTML/JS), so it exposes
  one `Ranking` namespace: `window.Ranking` in the browser, `module.exports` in Node.

  Concepts
    vote      the five slider values (0..1) a user gives a place: how formal, how
              pricey, how lively, how shared, how adventurous it is.
    profile   a restaurant's categorization = the average of ALL users' votes
              (blended with an editorial prior). It is derived, never stored.
    bucket    the sentiment picked first: liked | fine | disliked (owns a score band).
    similar   two places are comparable when they share a type (restaurant, bar,
              cafe...) and their votes are within SIMILARITY_RADIUS of each other.
    list      a user's best->worst ordering of one bucket. A new place is only ever
              compared against the SIMILAR places in that list.
    score     where the place lands among its similar places, inside its bucket's
              band. So "good for what it is": the best taco counter and the best
              tasting menu can both be ~9.8, because they never compete.
*/
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Ranking = api;
})(typeof self !== "undefined" ? self : this, function () {
  // ---------- Slider dimensions ----------
  // `weight` = how much that slider matters when deciding two places are "close".
  const DIMS = [
    {
      key: "formality", label: "Formality", weight: 1.0, core: true, low: "Grab & go", high: "Fine dining",
      words: [[0.2, "Grab & go"], [0.4, "Casual counter"], [0.62, "Casual sit-down"], [0.82, "Upscale"], [1.01, "Fine dining"]],
    },
    {
      key: "price", label: "Price", weight: 0.9, core: true, low: "$", high: "$$$$",
      words: [[0.17, "$ · under $15"], [0.5, "$$ · $15–30"], [0.83, "$$$ · $30–60"], [1.01, "$$$$ · $60+"]],
    },
    {
      key: "vibe", label: "Atmosphere", weight: 0.6, core: true, low: "Quiet & intimate", high: "Lively & loud",
      words: [[0.25, "Quiet & intimate"], [0.5, "Relaxed"], [0.75, "Buzzy"], [1.01, "Lively & loud"]],
    },
    {
      key: "sharing", label: "Dining style", weight: 0.7, low: "Own plate", high: "Shared & communal",
      words: [[0.25, "Individual plates"], [0.55, "Some sharing"], [0.8, "Family style"], [1.01, "Communal / DIY"]],
    },
    {
      key: "adventure", label: "Menu", weight: 0.5, low: "Comfort classics", high: "Adventurous",
      words: [[0.3, "Comfort classics"], [0.55, "Familiar, with a twist"], [0.75, "Adventurous"], [1.01, "Very adventurous"]],
    },
  ];
  const DIM_KEYS = DIMS.map((d) => d.key);
  const DIM_BY_KEY = Object.fromEntries(DIMS.map((d) => [d.key, d]));
  const CORE_KEYS = DIMS.filter((d) => d.core).map((d) => d.key);   // always shown
  const MORE_KEYS = DIMS.filter((d) => !d.core).map((d) => d.key);  // tucked under "More details"

  // The five numbers mean different things for different kinds of place, so each category
  // re-labels the same keys (restaurants are the default above). A "scale" for a bar is how
  // dive-y it is; for a café, how sweet it is.
  const DIM_OVERRIDES = {
    bar: {
      formality: { label: "Setting", low: "Dive", high: "Upscale lounge",
        words: [[0.25, "Dive bar"], [0.5, "Casual bar"], [0.75, "Polished & craft"], [1.01, "Upscale lounge"]] },
      price: { label: "Price", low: "$", high: "$$$$",
        words: [[0.17, "$ · cheap pints"], [0.5, "$$ · $8–12 drinks"], [0.83, "$$$ · $14+ cocktails"], [1.01, "$$$$ · top shelf"]] },
      vibe: { label: "Atmosphere", low: "Chill & quiet", high: "Loud & rowdy",
        words: [[0.25, "Chill & quiet"], [0.5, "Relaxed"], [0.75, "Lively"], [1.01, "Loud & rowdy"]] },
      sharing: { label: "Crowd size", low: "Date-sized", high: "Big groups",
        words: [[0.25, "Good for two"], [0.55, "Small groups"], [0.8, "Groups"], [1.01, "Big groups"]] },
      adventure: { label: "Drinks", low: "Classic pours", high: "Craft cocktails",
        words: [[0.3, "Classic pours"], [0.55, "Some craft"], [0.75, "Craft-forward"], [1.01, "Experimental"]] },
    },
    cafe: {
      formality: { label: "Setting", low: "Grab & go", high: "Sit & stay",
        words: [[0.25, "Grab & go"], [0.5, "Counter, a few seats"], [0.75, "Café seating"], [1.01, "Sit down & linger"]] },
      price: { label: "Price", low: "$", high: "$$$$",
        words: [[0.17, "$ · under $8"], [0.5, "$$ · $8–18"], [0.83, "$$$ · $18–35"], [1.01, "$$$$ · $35+"]] },
      vibe: { label: "Atmosphere", low: "Quiet & study-friendly", high: "Lively & social",
        words: [[0.25, "Study-quiet"], [0.5, "Cozy & calm"], [0.75, "Buzzy"], [1.01, "Lively & social"]] },
      sharing: { label: "Sweetness", low: "Not sweet", high: "Dessert-y",
        words: [[0.2, "Not sweet"], [0.45, "A little sweet"], [0.7, "Sweet"], [1.01, "Dessert-forward"]] },
      adventure: { label: "Menu", low: "Classics", high: "Specialty & creative",
        words: [[0.3, "Classics"], [0.55, "Some specialty"], [0.75, "Specialty"], [1.01, "Creative & experimental"]] },
    },
  };
  const dimCache = {};
  // The five sliders as they should read for this kind of place ("restaurant", "bar", "cafe").
  function dimsFor(category) {
    const cat = DIM_OVERRIDES[category] ? category : "restaurant";
    if (!dimCache[cat]) dimCache[cat] = DIMS.map((d) => ({ ...d, ...(DIM_OVERRIDES[cat] ? DIM_OVERRIDES[cat][d.key] : {}) }));
    return dimCache[cat];
  }

  // Plain-words reading of a slider value, e.g. describe("formality", 0.7) = "Upscale".
  function describe(key, v, category = "restaurant") {
    const dim = dimsFor(category).find((d) => d.key === key);
    return (dim.words.find(([max]) => v < max) || dim.words[dim.words.length - 1])[1];
  }

  // Search shortcuts: each sets a few sliders. They differ by kind of place.
  const OCCASIONS_BY_CATEGORY = {
    restaurant: {
      date_night: { label: "Date night", targets: { formality: 0.7, price: 0.65, vibe: 0.25 } },
      cheap_friends: { label: "Cheap with friends", targets: { formality: 0.2, price: 0.1, vibe: 0.7, sharing: 0.6 } },
      quick_bite: { label: "Quick bite", targets: { formality: 0.1, price: 0.1, sharing: 0.15 } },
      special: { label: "Special occasion", targets: { formality: 0.95, price: 0.95, vibe: 0.2 } },
      group_dinner: { label: "Group dinner", targets: { formality: 0.5, sharing: 0.85, vibe: 0.65 } },
    },
    bar: {
      date_drinks: { label: "Date drinks", targets: { formality: 0.7, vibe: 0.3, sharing: 0.2 } },
      cheap_pints: { label: "Cheap pints", targets: { formality: 0.15, price: 0.12 } },
      big_group: { label: "Big group night", targets: { vibe: 0.8, sharing: 0.85 } },
      fancy_cocktails: { label: "Fancy cocktails", targets: { formality: 0.85, price: 0.75, adventure: 0.85 } },
    },
    cafe: {
      study: { label: "Study session", targets: { formality: 0.7, vibe: 0.15, sharing: 0.1 } },
      quick_coffee: { label: "Quick coffee", targets: { formality: 0.1, price: 0.1, sharing: 0.1 } },
      sweet_treat: { label: "Sweet treat", targets: { price: 0.15, sharing: 0.9 } },
      catch_up: { label: "Catch-up", targets: { formality: 0.7, vibe: 0.45 } },
      treat_yourself: { label: "Treat yourself", targets: { formality: 0.85, price: 0.7, sharing: 0.9 } },
    },
  };
  const OCCASIONS = OCCASIONS_BY_CATEGORY.restaurant;
  function occasionsFor(category) {
    return OCCASIONS_BY_CATEGORY[category] || OCCASIONS_BY_CATEGORY.restaurant;
  }

  // ---------- Similarity ----------
  // How far apart two vote vectors are, 0 (identical) .. 1, as a weighted RMS.
  // `keys` limits it to some sliders (search only compares the ones you touched).
  function distance(a, b, keys = DIM_KEYS) {
    let sum = 0, wsum = 0;
    for (const k of keys) {
      const w = DIM_BY_KEY[k].weight;
      sum += w * (a[k] - b[k]) ** 2;
      wsum += w;
    }
    return wsum ? Math.sqrt(sum / wsum) : 0;
  }

  // Two places are "similar" (comparable) when this close.
  const SIMILARITY_RADIUS = 0.2;

  // Search match %, 100 = exactly what you slid to.
  function matchPct(d) {
    return Math.round(100 * Math.max(0, 1 - 1.6 * d));
  }
  const MIN_MATCH = 60; // search hides anything below this once a slider is set

  // ---------- Scoring ----------
  const BANDS = {
    disliked: { lo: 0.0, hi: 3.3 },
    fine: { lo: 3.4, hi: 6.7 },
    liked: { lo: 6.8, hi: 10.0 },
  };
  const BUCKETS = ["liked", "fine", "disliked"]; // best first
  const ALPHA = 1; // phantom "average" places at each end of a list (shrinkage)

  // Position of rank r (1 = best) in a list of n, shrunk toward 0.5.
  function percentile(r, n, alpha = ALPHA) {
    return (n - r + 0.5 + alpha) / (n + 2 * alpha);
  }

  function scoreFor(bucket, r, n, alpha = ALPHA) {
    const { lo, hi } = BANDS[bucket];
    return Math.round((lo + percentile(r, n, alpha) * (hi - lo)) * 10) / 10;
  }

  // A place can be several things at once (a coffee shop that turns into a wine bar at night),
  // so "same type" means "shares at least one type". A type is a string or a list of strings.
  const typesOf = (x) => (Array.isArray(x) ? x : [x]);
  const sharesType = (a, b) => {
    const bs = typesOf(b);
    return typesOf(a).some((t) => bs.includes(t));
  };
  const rowTypes = (x) => x.categories || x.category;

  // The places comparable to a vote, in list order. `rows` = one user's ratings
  // [{ restaurantId, bucket, position, vec, category, categories? }].
  function similarIds(rows, bucket, category, vec, excludeId, radius = SIMILARITY_RADIUS) {
    return rows
      .filter((x) => x.bucket === bucket && sharesType(rowTypes(x), category) && x.restaurantId !== excludeId && distance(x.vec, vec) <= radius)
      .sort((a, b) => a.position - b.position)
      .map((x) => x.restaurantId);
  }

  // One user's scores, derived from their ordered lists:
  // { [restaurantId]: { score, bucket, rank, n, category } }
  // rank/n are measured among the place's similar neighbours in the same bucket.
  function computeUserScores(rows, radius = SIMILARITY_RADIUS) {
    const out = {};
    for (const bucket of BUCKETS) {
      const list = rows.filter((x) => x.bucket === bucket).sort((a, b) => a.position - b.position);
      list.forEach((x, i) => {
        let before = 0, others = 0;
        list.forEach((y, j) => {
          if (i === j || !sharesType(rowTypes(y), rowTypes(x)) || distance(x.vec, y.vec) > radius) return;
          others++;
          if (j < i) before++;
        });
        const r = before + 1, n = others + 1;
        out[x.restaurantId] = { score: scoreFor(bucket, r, n), bucket, rank: r, n, category: x.category };
      });
    }
    return out;
  }

  // ---------- Crowd profile (a restaurant's categorization) ----------
  // Average of everyone's votes, blended with the editorial prior as `m` extra votes.
  function crowdProfile(base, votes, m = 2) {
    const out = {};
    for (const k of DIM_KEYS) {
      out[k] = (votes.reduce((a, v) => a + v[k], 0) + m * base[k]) / (votes.length + m);
    }
    return out;
  }

  // General (community) score: everyone's derived scores, shrunk toward the baseline.
  function generalScore(baseScore, scores, m = 4) {
    const total = scores.reduce((a, s) => a + s, 0) + m * baseScore;
    return Math.round((total / (scores.length + m)) * 10) / 10;
  }

  // Friends' recommendation: shrunk mean of friends' scores. ratings: [{ score, weight }]
  function recScore(ratings, prior = 7.0, m = 2) {
    const num = ratings.reduce((a, r) => a + r.weight * r.score, 0) + m * prior;
    const den = ratings.reduce((a, r) => a + r.weight, 0) + m;
    return Math.round((num / den) * 10) / 10;
  }

  // ---------- Binary insertion (step machine) ----------
  // The UI drives it one comparison at a time:
  //   startInsertion -> nextOpponent -> answer -> ... -> done
  function startInsertion(pool) {
    return { pool, lo: 0, hi: pool.length, skipped: [] };
  }

  function nextOpponent(state) {
    if (state.lo >= state.hi) return null;
    const mid = Math.floor((state.lo + state.hi) / 2);
    return { index: mid, id: state.pool[mid] };
  }

  // choice: "new" (new place is better), "existing" (existing is better), "skip" (too different)
  function answer(state, choice) {
    const mid = Math.floor((state.lo + state.hi) / 2);
    if (choice === "new") return { ...state, hi: mid };
    if (choice === "existing") return { ...state, lo: mid + 1 };
    const pool = state.pool.filter((_, i) => i !== mid);
    return { ...state, pool, hi: state.hi - 1, skipped: [...state.skipped, state.pool[mid]] };
  }

  function finalIndex(state) {
    return state.lo;
  }

  // Where the new place goes in the user's whole bucket list `order` (ids, best
  // first). The pool was only the similar places, so everything else in `order`
  // is simply not compared and carries no information. The new place goes right
  // after the nearest compared place that beat it (or right before the best one
  // it beat; or at the end when nothing was compared).
  function insertionIndex(order, state) {
    const reduced = state.pool;
    const lo = finalIndex(state);
    if (reduced.length === 0) return order.length;
    if (lo === 0) return order.indexOf(reduced[0]);
    return order.indexOf(reduced[lo - 1]) + 1;
  }

  // Rough number of comparisons for a pool of n: ceil(log2(n + 1)).
  function estimateComparisons(n) {
    return n <= 0 ? 0 : Math.ceil(Math.log2(n + 1));
  }

  // ---------- Order helpers (immutable) ----------
  function insertId(order, id, index) {
    const out = order.filter((x) => x !== id);
    out.splice(Math.max(0, Math.min(index, out.length)), 0, id);
    return out;
  }
  function removeId(order, id) {
    return order.filter((x) => x !== id);
  }

  // "#2 of 3 similar places you liked"
  const BUCKET_PHRASES = { liked: "you liked", fine: "you thought were fine", disliked: "you didn't like" };
  const NOUNS = {
    restaurant: ["place", "places"], bar: ["bar", "bars"], cafe: ["café", "cafés"],
  };
  function contextLine({ rank, n, bucket, category }) {
    const noun = (NOUNS[category] || NOUNS.restaurant)[n === 1 ? 0 : 1];
    return `#${rank} of ${n} similar ${noun} ${BUCKET_PHRASES[bucket]}`;
  }

  return {
    DIMS, DIM_KEYS, DIM_BY_KEY, CORE_KEYS, MORE_KEYS, dimsFor, OCCASIONS, OCCASIONS_BY_CATEGORY, occasionsFor, BANDS, BUCKETS, ALPHA, SIMILARITY_RADIUS, MIN_MATCH,
    describe, distance, matchPct, percentile, scoreFor, similarIds, sharesType, computeUserScores,
    crowdProfile, generalScore, recScore,
    startInsertion, nextOpponent, answer, finalIndex, insertionIndex, estimateComparisons,
    insertId, removeId, contextLine,
  };
});
