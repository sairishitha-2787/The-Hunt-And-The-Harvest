// Flag-drum country picker: a vertical scroll-snap list with a CSS 3D tilt,
// no library. Used on #/countries and on the household setup screen.
//
// - The drum is a real listbox (role="listbox", role="option",
//   aria-activedescendant): arrow keys, Home/End, PageUp/PageDown and
//   type-to-jump by country name. Selection follows the centred row.
// - A native <select> always stays in the page, kept in sync: it is the
//   fallback when the drum can't run (no scroll-snap or 3D transforms) and
//   the accessible equivalent. It carries the form `name`, so forms read it.
// - Choosing a country never touches the URL.
// - prefers-reduced-motion: the CSS flattens the drum (no tilt) and scrolling
//   jumps instead of gliding.
// Flags are self-hosted SVGs in flags/ (flag-icons, MIT; see flags/LICENSE).
//
// The pure helpers below have no DOM code, so they are tested in Node.

export const ROW_PX = 44; // every row, flag and name, is 44px tall
const VISIBLE_ROWS = 5;

/** Next index for a navigation key, or null if the key isn't one. */
export function keyIndex(key, i, n, page = VISIBLE_ROWS) {
  const clamp = (j) => Math.max(0, Math.min(n - 1, j));
  switch (key) {
    case "ArrowDown": return clamp(i + 1);
    case "ArrowUp": return clamp(i - 1);
    case "Home": return 0;
    case "End": return n - 1;
    case "PageDown": return clamp(i + page);
    case "PageUp": return clamp(i - page);
    default: return null;
  }
}

/** Lower case, accents removed: "Česko" and "cesko" match. */
export function fold(text) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Type-to-jump: the first name starting with `typed`, searching from the row
 * after `from` and wrapping. Repeating one letter ("ss") cycles through the
 * names starting with it. Returns -1 if nothing matches.
 */
export function typeAhead(names, typed, from) {
  const q = fold(typed);
  if (!q) return -1;
  const single = [...q].every((ch) => ch === q[0]);
  const prefix = single ? q[0] : q;
  const n = names.length;
  // A longer query may still match the current row; a single letter moves on.
  const start = single ? from + 1 : from;
  for (let k = 0; k < n; k++) {
    const j = (start + k + n) % n;
    if (fold(names[j]).startsWith(prefix)) return j;
  }
  return -1;
}

/** Can this browser run the drum? Otherwise only the <select> is shown. */
export function drumSupported() {
  return typeof CSS !== "undefined" && typeof CSS.supports === "function" &&
    CSS.supports("scroll-snap-type", "y mandatory") &&
    CSS.supports("transform-style", "preserve-3d") &&
    CSS.supports("transform", "rotateX(10deg)");
}

/**
 * Build the picker.
 *   id          unique prefix for element ids
 *   label       visible label ("Pick a country")
 *   name        form field name for the <select> (optional)
 *   countries   [{ code, name }] in display order
 *   placeholder first row, value "" ("Choose a country", "No country")
 *   value       selected code, or ""
 *   onChange    called with the new code ("" for the placeholder)
 * Returns { element, select }.
 */
export function createCountryPicker({ id, label, name, countries, placeholder, value = "", onChange }) {
  const items = [{ code: "", name: placeholder }, ...countries];
  const names = items.map((c) => c.name);
  let index = Math.max(0, items.findIndex((c) => c.code === value));

  const el = (tag, attrs = {}, ...kids) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      node.setAttribute(k, v === true ? "" : v);
    }
    node.append(...kids);
    return node;
  };

  // --- Native select: fallback and accessible equivalent -------------------
  const select = el("select", { id: `${id}-select`, name });
  items.forEach((c, i) => {
    const opt = el("option", { value: c.code }, c.name);
    opt.selected = i === index;
    select.append(opt);
  });

  if (!drumSupported()) {
    const element = el("div", { class: "country-picker is-fallback" },
      el("label", { for: `${id}-select` }, label), select);
    select.addEventListener("change", () => {
      index = select.selectedIndex;
      onChange?.(items[index].code);
    });
    return { element, select };
  }

  // --- The drum ---------------------------------------------------------------
  const labelId = `${id}-label`;
  const list = el("ul", {
    id: `${id}-list`, class: "drum-list", role: "listbox", tabindex: "0",
    "aria-labelledby": labelId,
  });
  const drum = el("div", { class: "drum" }, list);
  const rows = items.map((c, i) => {
    const flag = c.code
      ? el("img", { src: `flags/${c.code.toLowerCase()}.svg`, alt: "", width: "24", height: "18",
        loading: "lazy", decoding: "async", class: "drum-flag" })
      : el("span", { class: "drum-flag drum-flag-none", "aria-hidden": "true" });
    const row = el("li", { id: `${id}-opt-${i}`, role: "option", class: "drum-row",
      "aria-selected": "false" }, flag, el("span", { class: "drum-name" }, c.name));
    row.addEventListener("click", () => choose(i, true));
    list.append(row);
    return row;
  });

  const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  // Tilt: each row's distance from the centre, in rows, as a CSS variable.
  // The CSS turns it into rotateX and opacity (and ignores it under reduced
  // motion). CSSOM, not style attributes: allowed under style-src 'self'.
  let frame = 0;
  const tilt = () => {
    frame = 0;
    const centre = list.scrollTop / ROW_PX;
    rows.forEach((row, i) => {
      const d = Math.max(-3, Math.min(3, i - centre));
      row.style.setProperty("--d", d.toFixed(3));
    });
  };
  const queueTilt = () => { if (!frame) frame = requestAnimationFrame(tilt); };

  // While the script scrolls to a chosen row, positions passing the centre
  // must not be taken as a new choice: settle() waits for the target. Any
  // wheel, touch or pointer input hands control back to the user.
  let targetTop = null;
  const scrollTo = (i, smooth) => {
    targetTop = i * ROW_PX;
    list.scrollTo({ top: targetTop, behavior: smooth && !reduceMotion() ? "smooth" : "auto" });
  };
  for (const type of ["wheel", "touchstart", "pointerdown"]) {
    list.addEventListener(type, () => { targetTop = null; }, { passive: true });
  }

  // Nothing chosen (the placeholder, row 0): the placeholder sits at the top
  // of the visible rows, with no blank band above it. Once a country is
  // chosen the drum centres the selection. Row i is selected at scrollTop
  // i * ROW_PX in both layouts, so only the padding and the band move.
  function mark(i) {
    drum.classList.toggle("is-empty", i === 0);
    rows.forEach((row, j) => row.setAttribute("aria-selected", String(j === i)));
    list.setAttribute("aria-activedescendant", rows[i].id);
  }

  function choose(i, scroll) {
    const changed = i !== index;
    const toEmpty = i === 0 && !drum.classList.contains("is-empty");
    index = i;
    mark(i);
    select.selectedIndex = i;
    if (toEmpty) {
      // Dropping the top padding makes the browser re-snap in the same frame,
      // which would cancel a smooth scroll: lay out now and jump to the top.
      void list.offsetHeight;
      scrollTo(0, false);
    } else if (scroll) scrollTo(i, true);
    if (changed) onChange?.(items[i].code);
  }

  // A drag or wheel spin selects the row it settles on.
  let settleTimer = 0;
  const settle = () => {
    if (targetTop !== null) {
      // Reached (or snapped to) the target: done. Otherwise keep waiting.
      if (Math.abs(list.scrollTop - targetTop) <= 2 ||
          Math.round(list.scrollTop / ROW_PX) === Math.round(targetTop / ROW_PX)) targetTop = null;
      return;
    }
    const i = Math.max(0, Math.min(items.length - 1, Math.round(list.scrollTop / ROW_PX)));
    if (i !== index) choose(i, false);
  };
  list.addEventListener("scroll", () => {
    queueTilt();
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 120);
  }, { passive: true });

  let typed = "";
  let typedTimer = 0;
  list.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const next = keyIndex(e.key, index, items.length);
    if (next !== null) {
      e.preventDefault();
      choose(next, true);
      return;
    }
    if (e.key.length === 1 && e.key !== " ") {
      clearTimeout(typedTimer);
      typed += e.key;
      typedTimer = setTimeout(() => { typed = ""; }, 600);
      const j = typeAhead(names, typed, index);
      if (j >= 0) { e.preventDefault(); choose(j, true); }
    }
  });

  select.addEventListener("change", () => choose(select.selectedIndex, true));

  const element = el("div", { class: "country-picker" },
    el("p", { id: labelId, class: "picker-label" }, label),
    drum,
    el("label", { for: `${id}-select`, class: "picker-alt-label" }, "Or choose from a list"),
    select);

  // Place the drum once it is in the page (scrollTop needs layout).
  mark(index);
  requestAnimationFrame(() => { scrollTo(index, false); tilt(); });

  return { element, select };
}
