/*
  Line icons (24x24, stroke = currentColor) in the style of Beli's UI, plus a helper
  that fills every [data-icon="name"] element.
*/
const Icons = (() => {
  const wrap = (inner, extra = "") =>
    `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${inner}</svg>`;
  const set = {
    feed: wrap('<rect x="4" y="3.5" width="12.5" height="17" rx="2"/><path d="M16.5 8H19a1.5 1.5 0 0 1 1.5 1.5V18a2.5 2.5 0 0 1-2.5 2.5"/><path d="M7.5 8h6M7.5 12h6M7.5 16h3.5"/>'),
    list: wrap('<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.5" cy="6.5" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="17.5" r="1" fill="currentColor"/>'),
    plus: wrap('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.2"'),
    trophy: wrap('<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 5.5H5.5a1.5 1.5 0 0 0 0 4H8M16 5.5h2.5a1.5 1.5 0 0 1 0 4H16"/><path d="M12 13v4M9 20h6M10.5 17h3"/>'),
    calendar: wrap('<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3.5v3M15 3.5v3"/><path d="M8 14h1M12 14h1M16 14h.01M8 17h1M12 17h1"/>'),
    bell: wrap('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15L6 16.5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
    menu: wrap('<path d="M4 7h16M4 12h16M4 17h16"/>', 'stroke-width="2"'),
    search: wrap('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
    nav: wrap('<path d="M4 11.5L20 4l-7.5 16-2-6.5L4 11.5z" fill="currentColor"/>'),
    trending: wrap('<path d="M3 17l6-6 4 4 7.5-8"/><path d="M15 7h5.5v5.5"/>'),
    people: wrap('<circle cx="9" cy="8.5" r="3.2" fill="currentColor"/><path d="M3 19c.5-3.2 3-5 6-5s5.5 1.8 6 5" fill="currentColor"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16.5 14c2.3 0 4 1.3 4.5 4"/>'),
    heart: wrap('<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>'),
    heartfill: wrap('<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" fill="currentColor"/>'),
    comment: wrap('<path d="M20.5 12a8 8 0 0 1-11.7 7.1L4 20.5l1.4-4.3A8 8 0 1 1 20.5 12z"/>'),
    send: wrap('<path d="M21 3L10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3z"/>'),
    check: wrap('<circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.8 2.8L16.3 9.5"/>'),
    back: wrap('<path d="M15 5l-7 7 7 7"/>', 'stroke-width="2.2"'),
    chevdown: wrap('<path d="M6 9.5l6 6 6-6"/>', 'stroke-width="2"'),
    chevright: wrap('<path d="M9.5 6l6 6-6 6"/>', 'stroke-width="2"'),
    pin: wrap('<path d="M12 21s-6.5-6.1-6.5-11A6.5 6.5 0 0 1 12 3.5 6.5 6.5 0 0 1 18.5 10c0 4.9-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
    target: wrap('<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
    sliders: wrap('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>'),
    bookmark: wrap('<path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-4.2L6 20V5.5a1 1 0 0 1 1-1z"/>'),
    bookmarkfill: wrap('<path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-4.2L6 20V5.5a1 1 0 0 1 1-1z" fill="currentColor"/>'),
    share: wrap('<path d="M12 15V3.5M7.5 8L12 3.5 16.5 8"/><path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/>'),
    tag: wrap('<path d="M4 12.5V5a1 1 0 0 1 1-1h7.5L20 11.5 12.5 19 5 12.5z"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/>'),
    clock: wrap('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    more: wrap('<circle cx="5.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor"/>'),
    chevup: wrap('<path d="M6 14.5l6-6 6 6"/>', 'stroke-width="2"'),
    close: wrap('<path d="M6 6l12 12M18 6L6 18"/>', 'stroke-width="2"'),
  };
  function hydrate(root = document) {
    root.querySelectorAll("[data-icon]").forEach((el) => {
      if (!el.dataset.iconDone) {
        el.innerHTML = set[el.dataset.icon] || "";
        el.dataset.iconDone = "1";
      }
    });
  }
  return { ...set, hydrate };
})();
