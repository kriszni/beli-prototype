/*
  Small shared UI pieces: the slider component, toasts, and number animation.
*/

// ---------- Slider rows ----------
// One slider per Ranking.DIMS entry. Used by the rating flow (describe a place, with
// a tick showing where other diners put it) and by search (what you're in the mood for).
const Sliders = {
  rowHTML(dim, { value, active = true, crowd = null, anyText = "Any", category = "restaurant" }) {
    const v = value == null ? 0.5 : value;
    return `
      <div class="slider-row ${active ? "" : "inactive"}" data-key="${dim.key}" data-cat="${category}">
        <div class="slider-head">
          <span class="slider-name">${dim.label}</span>
          <span class="slider-value">${active ? Ranking.describe(dim.key, v, category) : anyText}</span>
        </div>
        <div class="slider-wrap" style="--pct:${Math.round(v * 100)}%;--crowd:${crowd == null ? 0 : crowd}">
          <input type="range" class="vibe-range" min="0" max="100" step="1" value="${Math.round(v * 100)}" aria-label="${dim.label}" data-key="${dim.key}" />
          ${crowd == null ? "" : `<span class="crowd-tick" title="Other diners: ${Ranking.describe(dim.key, crowd, category)}"></span>`}
        </div>
        <div class="slider-ends"><span>${dim.low}</span><span>${dim.high}</span></div>
      </div>`;
  },

  // Wire every slider inside `container`. onChange(key, value01, rowEl) fires while dragging.
  wire(container, onChange) {
    container.querySelectorAll(".vibe-range").forEach((input) => {
      input.addEventListener("input", () => {
        const row = input.closest(".slider-row");
        const v = input.value / 100;
        row.querySelector(".slider-wrap").style.setProperty("--pct", `${input.value}%`);
        row.classList.remove("inactive");
        row.querySelector(".slider-value").textContent = Ranking.describe(input.dataset.key, v, row.dataset.cat);
        onChange(input.dataset.key, v, row);
      });
    });
  },

  // Programmatic update (e.g. an occasion shortcut moved the sliders).
  set(row, v) {
    const input = row.querySelector(".vibe-range");
    input.value = Math.round(v * 100);
    row.querySelector(".slider-wrap").style.setProperty("--pct", `${input.value}%`);
    row.classList.remove("inactive");
    row.querySelector(".slider-value").textContent = Ranking.describe(input.dataset.key, v, row.dataset.cat);
  },

  clear(row, anyText = "Any") {
    row.classList.add("inactive");
    row.querySelector(".slider-value").textContent = anyText;
  },
};

// ---------- Toast ----------
let toastTimer = null;
// toast("Saved") or toast("Photo removed", { label: "Undo", onClick }) (stays a little longer).
function toast(msg, action) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.toggle("has-action", !!action);
  if (action) {
    const b = document.createElement("button");
    b.className = "toast-action"; b.textContent = action.label;
    b.addEventListener("click", () => { clearTimeout(toastTimer); el.classList.remove("show"); action.onClick(); });
    el.appendChild(b);
  }
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), action ? 5000 : 2400);
}

// ---------- Number count-up (result score) ----------
function animateNumber(el, to, ms = 700, decimals = 1) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = to.toFixed(decimals);
    return;
  }
  const start = performance.now();
  const from = Math.max(0, to - 3);
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  function frame(now) {
    const t = Math.min(1, (now - start) / ms);
    el.textContent = (from + (to - from) * ease(t)).toFixed(decimals);
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Fade images in once they've loaded (CSS hides an <img> until it has .loaded).
document.addEventListener("load", (e) => {
  if (e.target.tagName === "IMG") e.target.classList.add("loaded");
}, true);
