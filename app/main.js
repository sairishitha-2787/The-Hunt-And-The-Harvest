// UI for the site. All state lives in the `state` variable below: nothing is
// stored in localStorage or cookies, and nothing is sent anywhere. The URL
// holds only the page name (#/, #/tool, #/countries, #/methods), never an answer or a
// name. Refreshing the page clears everything.

import { ANSWERS, QUESTIONS } from "./questions.js";
import { compare, describePosition, fromPosition, toPosition } from "./logic.js";
import { agreedAssignment, gap, load, parseHours, suggestions } from "./planner.js";
import { CLOSING, INTRO as TALK_INTRO, starters } from "./talk.js";
import { NAV_LINKS, clearsSession, navVisible, routeOf } from "./routes.js";
import { SEX_LABEL, ciText, groupText, orderCountries, pct, pickList, resultText, smallNote,
  verdictWord } from "./countries.js";
import { createCountryPicker } from "./country-picker.js";
import { COMMIT_URL, FULL_METHODS, REPO, SAMPLE_FLOW, SECTIONS } from "./methods.js";
import { countAt, driftFrom, formatCount, funnelWidths, heroMarks, stackRows, stackSegments }
  from "./story.js";

// The page is drawn into a new <main>, swapped in for the static one in
// index.html (which shows the title and a no-JavaScript note). A new element
// has no earlier position, so the first render is not a layout shift.
const app = document.createElement("main");
app.id = "app";
document.getElementById("app").replaceWith(app);

let countryData = null; // app/data/country_tasks.json, for the landing hero's figures
let sayDo = null; // app/data/say_do.json, for the country view and the landing dots
let sampleFlow = null; // app/data/sample_flow.json, for the landing story
let loading = true; // until all three files have arrived (or failed)

let state = freshState();

function freshState() {
  return {
    screen: "intro", // intro -> answer-A -> pass -> answer-B -> reveal <-> planner
    nameA: "",
    nameB: "",
    step: 0, // index into QUESTIONS on the answer-A / answer-B screens
    answers: { A: {}, B: {} },
    plan: null, // set when the planner is first opened; see freshPlan()
    error: "",
  };
}

// --- Small DOM helper ------------------------------------------------------
// Builds elements with textContent only, so names typed by users are never
// parsed as HTML.
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === false || value === null || value === undefined) continue;
    if (key === "class") el.className = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key in el && typeof value !== "string") el[key] = value;
    else el.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

// SVG elements need their own namespace. Used for decoration and for the
// country chart (whose numbers are also in a table under it).
function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  el.append(...children);
  return el;
}

const nameOf = (who) => (who === "A" ? state.nameA : state.nameB);
const otherOf = (who) => (who === "A" ? "B" : "A");

// --- Routing ---------------------------------------------------------------
// Hash routes work on static hosting with no server rules. The landing story
// is #/ and the household tool lives at #/tool. Leaving the tool for another
// page clears the session (names and answers), so coming back starts at setup
// and never shows anyone's answers again. routeOf(), navVisible() and
// clearsSession() live in routes.js so they can be tested without a DOM.
const ROUTES = {
  "/": renderLanding,
  "/tool": () => screens[state.screen](),
  "/countries": renderCountries,
  "/methods": renderMethods,
};

// --- Rendering -------------------------------------------------------------
const screens = {
  intro: renderIntro,
  "answer-A": () => renderAnswers("A"),
  pass: renderPass,
  "answer-B": () => renderAnswers("B"),
  reveal: renderReveal,
  planner: renderPlanner,
};

// --- Top bar -----------------------------------------------------------------
// Built once, outside #app, and updated by render(): hidden on the
// mid-session screens; the current page has aria-current="page".
// "Skip to content" moves focus to the page's h1 without touching the hash
// (a #fragment would be read as a route).
const navLinks = NAV_LINKS.map(([route, label]) => h("a", { href: `#${route}` }, label));
const skipLink = h("a", { class: "skip-link", href: "#app", onclick: (e) => {
  e.preventDefault();
  focusHeading();
} }, "Skip to content");
const siteNav = h("header", { class: "site-nav" },
  skipLink,
  h("nav", { class: "site-nav-inner", "aria-label": "Main" },
    h("a", { class: "site-name", href: "#/" }, "The Hunt and the Harvest"),
    h("ul", { class: "site-links" }, navLinks.map((a) => h("li", {}, a)))));
app.before(siteNav);

// The landing's first screen is the viewport less the top bar; the bar's
// height is read here, before the first render, and kept up to date.
const setNavHeight = () =>
  document.documentElement.style.setProperty("--nav-h", `${siteNav.offsetHeight}px`);
setNavHeight();
new ResizeObserver(setNavHeight).observe(siteNav);

function updateNav(route) {
  siteNav.hidden = !navVisible(route, state.screen);
  navLinks.forEach((a, i) => {
    if (NAV_LINKS[i][0] === route) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

function focusHeading() {
  const heading = app.querySelector("h1");
  if (heading) {
    heading.tabIndex = -1;
    heading.focus();
  }
}

// The page box for a route. Countries and Methods also get the desktop
// gutter art (style.css, 1100px and up).
function mainClass(route) {
  if (route === "/") return "landing";
  if (route === "/methods") return "wrap wrap-wide gutter-art";
  return route === "/countries" ? "wrap gutter-art" : "wrap";
}

let lastRoute = routeOf(location.hash);
let rendered = false;
let stopStory = () => {};

function render() {
  stopStory();
  stopStory = () => {};
  const route = routeOf(location.hash);
  if (clearsSession(lastRoute, route)) state = freshState();
  lastRoute = route;
  updateNav(route);
  const isLanding = route === "/";
  app.className = mainClass(route);
  // Screens leave out optional parts as null (e.g. the first-question hint);
  // replaceChildren would print those as text, so drop them here, as h() does.
  app.replaceChildren(...ROUTES[route]().filter((c) => c !== null && c !== undefined && c !== false));
  window.scrollTo(0, 0);
  if (isLanding) stopStory = startStory(app);
  // Move focus to the new heading so screen readers announce the new screen.
  // Not on the first load: focus stays at the top of the document, so the
  // first Tab reaches "Skip to content" and the top bar.
  if (rendered) focusHeading();
  rendered = true;
}

function go(screen) {
  state.error = "";
  state.screen = screen;
  render();
}

function errorBox() {
  if (!state.error) return null;
  return h("p", { class: "error", role: "alert", id: "form-error" }, state.error);
}

// "Answers stay on this device": shown on the landing, question and reveal
// screens (UI brief section 2).
function privacyLabel() {
  return h("p", { class: "privacy-label" }, "Answers stay on this device");
}

// --- Landing (#/): a five-part scroll story --------------------------------
// Hero, how it works, where the numbers come from, find your country, and the
// call to action. Every figure is loaded from data/ (the hero from the summary
// block in country_tasks.json, the flow from sample_flow.json, the dots from
// say_do.json); if a file fails to load, its figures are left out rather than
// typed in here. Motion: style.css animates transform and opacity only, tied
// to scroll where the browser supports scroll-driven animations; otherwise
// startStory() below adds .is-in from an IntersectionObserver. With reduced
// motion everything is drawn in its final place and nothing moves.
//
// The landing does not wait for the data: its text, layout and art are drawn
// at once, and each part made from data starts as a slot (slot() below) that
// fillLanding() swaps for the real part, or removes, when the files arrive.
function renderLanding() {
  return [renderHero(), renderFound(), renderFlow(), renderCountryDots(), renderCta(), renderClosing()];
}

// A placeholder for a part of the landing made from data. It takes the
// part's final box, so nothing visible moves when the part arrives; what
// would hold a figure is .is-pending (hidden, and hidden from screen readers).
// FIG stands in for a count of up to two digits, so text wraps as it will.
const FIG = "\u2007\u2007"; // two figure spaces
function slot(name, el) {
  el.classList.add("slot");
  el.setAttribute("data-slot", name);
  return el;
}

// Swaps every slot on the landing for its part, now that the data is here
// (or for nothing, when its file failed), then restarts the story motion so
// it sees the new parts. Only these parts change: no re-render, so scroll
// position and focus are kept.
const SLOT_PARTS = {
  kicker: (old) => heroKicker(old),
  finding: () => heroFinding(),
  vbars: () => verdictBars(),
  "vbar-note": () => vbarNote(),
  funnel: () => funnelList(),
  dots: () => renderCountryDots(),
  cta: () => ctaTitle(),
};

function fillLanding() {
  for (const el of app.querySelectorAll(".slot")) {
    const part = SLOT_PARTS[el.getAttribute("data-slot")](el);
    if (part) el.replaceWith(part);
    else el.remove();
  }
  stopStory();
  stopStory = startStory(app);
}

function landingArt() {
  // Three horizontal bands of the same picture (one download); on scroll each
  // band shifts sideways by at most 12px (style.css).
  const band = (i) => h("div", { class: `art-band art-band-${i}` },
    h("picture", {},
      h("source", { media: "(min-width: 900px)", srcset: "img/static4-w.webp", type: "image/webp" }),
      h("img", { src: "img/static4-p.webp", alt: "", decoding: "async" })));
  return h("div", { class: "landing-art", "aria-hidden": "true" },
    band(1), band(2), band(3),
    h("span", { class: "deco deco-l" }, "+"),
    h("span", { class: "deco deco-r" }, "+"),
    svg("svg", { class: "deco deco-star", "aria-hidden": "true", focusable: "false",
      viewBox: "0 0 24 24", fill: "none",
      stroke: "currentColor", "stroke-width": "1.2" },
      svg("path", { d: "M12 2l2.9 6.9 7.1.6-5.4 4.7 1.7 7.3L12 17.8 5.7 21.5l1.7-7.3L2 9.5l7.1-.6z" })));
}

function renderHero() {
  const text = h("div", { class: "landing-text" },
    h("div", { class: "kickers" },
      heroKicker(),
      h("span", { class: "kicker" }, "Fieldwork 2021–25")),
    h("h1", {}, "The Hunt", h("br"), "and the Harvest"),
    h("p", { class: "lede" }, "Who cares for sick family? Women and men remember it differently."));
  return h("section", { class: "hero", "data-reveal": "scroll" },
    h("div", { class: "hero-sticky" },
      landingArt(),
      h("div", { class: "landing-inner" }, text, heroFinding())));
}

// The first kicker; without the file it names the survey. When it replaces
// its placeholder (`old`) it keeps at least the placeholder's width, so
// "Fieldwork" beside it (from 900px) does not move: the count's digits are
// narrower than the figure spaces that held their place.
function heroKicker(old) {
  if (loading) {
    return slot("kicker", h("span", { class: "kicker is-pending", "aria-hidden": "true" },
      `ISSP · ${FIG} countries`));
  }
  const s = countryData && countryData.summary;
  const kicker = h("span", { class: "kicker" }, s ? `ISSP · ${s.n_countries} countries` : "ISSP 2022");
  if (old) kicker.style.setProperty("min-width", `${old.offsetWidth}px`);
  return kicker;
}

// The finding panel appears whole when the data arrives: the hero is a full
// screen tall and the panel sits at its foot (below 900px) or in its own
// grid column (from 900px), so adding it moves nothing else.
function heroFinding() {
  if (loading) return slot("finding", h("div", { hidden: true }));
  const s = countryData && countryData.summary;
  return s ? renderFinding(s) : null;
}

// --- The glowing gap (UI brief section 4) -------------------------------------
// One 5-notch track: a filled dot, a hollow ring and, when they differ, a bar
// joining them. The bar glows only when `glow` is set (a disagreement, or the
// landing finding). dot and ring are percentages (0-100), or null for no mark.
// The track is never the only signal: `label` is its spoken description, and
// every caller also shows the same facts as text.
function gapTrack({ dot, ring, glow, label }) {
  const both = dot !== null && ring !== null;
  const cls = ["track", glow && "is-glow", (!both || dot === ring) && "no-gap",
    dot === null && "no-dot", ring === null && "no-ring"].filter(Boolean).join(" ");
  const track = h("div", { class: cls, role: "img", "aria-label": label },
    h("div", { class: "track-rule" }),
    [0, 1, 2, 3, 4].map(() => h("div", { class: "track-tick" })),
    h("div", { class: "track-gap" }),
    h("div", { class: "track-ring" }),
    h("div", { class: "track-dot" }));
  // CSSOM, not a style attribute: allowed under style-src 'self'.
  track.style.setProperty("--dot", `${dot ?? 0}%`);
  track.style.setProperty("--ring", `${ring ?? 0}%`);
  return track;
}

function renderFinding(s) {
  const women = Math.round(s.women_pct_mean);
  const men = Math.round(s.men_pct_mean);
  const track = gapTrack({
    dot: s.women_pct_mean, ring: s.men_pct_mean, glow: true,
    label: "Gap between the share of women and the share of men saying the woman " +
      `usually looks after sick family. ${women} percent of women, ${men} percent of men.`,
  });
  // The dot and ring start together, half way, and move apart as you scroll.
  // Offsets in cqw (1% of the track's width), so only transform moves them.
  const { start } = heroMarks(s.women_pct_mean, s.men_pct_mean, 0);
  track.classList.add("track-meet");
  track.style.setProperty("--from-dot", `${(start - s.women_pct_mean).toFixed(2)}cqw`);
  track.style.setProperty("--from-ring", `${(start - s.men_pct_mean).toFixed(2)}cqw`);

  return h("section", { class: "finding", "aria-labelledby": "finding-title" },
    h("h2", { class: "kicker finding-panel-kicker", id: "finding-title" }, "What the survey found"),
    h("div", { class: "finding-figures" },
      h("div", {},
        h("p", { class: "figure-num" }, `${women}%`),
        h("p", { class: "figure-caption" }, "of women say the woman usually does it")),
      h("div", { class: "figure-men" },
        h("p", { class: "figure-num" }, `${men}%`),
        h("p", { class: "figure-caption" }, "of men say so"))),
    track,
    h("div", { class: "track-ends", "aria-hidden": "true" }, h("span", {}, "0%"), h("span", {}, "100%")),
    h("p", { class: "finding-note" },
      `● women ○ men · ${s.n_countries}-country average, different households.`));
}

// What we found: the say_do.json verdict counts as two stacked bars, men
// and women, on one scale of every country, so the two bars compare directly.
// The unfilled end is the groups too small to call. Every segment is also
// written out in text below its bar (the bar itself is hidden from screen
// readers); the bars grow in with the same motion as the narrowing bar.
const VERDICT_KEYS = [
  ["clear_majority", "clear majority"],
  ["clear_minority", "clear minority"],
  ["unclear", "unclear"],
];

// counts is null while the data loads: the row is drawn with its label and
// an empty bar, and the key (the counts) is held hidden in its place.
function verdictBar(sex, counts, total) {
  const segs = counts ? stackSegments(counts, VERDICT_KEYS.map(([k]) => k), total) : [];
  const bar = h("div", { class: "vbar", "aria-hidden": "true" }, segs.map((s) => {
    const seg = h("span", { class: `vseg vseg-${s.key.replace("_", "-")}` });
    seg.style.setProperty("--start", String(s.start));
    seg.style.setProperty("--width", String(s.width));
    return seg;
  }));
  return h("li", { class: "vbar-row" },
    h("p", { class: "vbar-label" }, SEX_LABEL[sex]),
    bar,
    h("ul", counts ? { class: "vbar-key" } : { class: "vbar-key is-pending", "aria-hidden": "true" },
      VERDICT_KEYS.map(([k, word]) =>
        h("li", {}, h("span", { class: `vkey vseg-${k.replace("_", "-")}`, "aria-hidden": "true" }),
          `${counts ? counts[k] : FIG} ${word}`))));
}

function verdictBars() {
  if (loading) {
    return slot("vbars", h("ul", { class: "vbars" },
      verdictBar("man", null, 0), verdictBar("woman", null, 0)));
  }
  if (!sayDo) return null;
  const total = sayDo.countries.length;
  const { man, woman } = sayDo.counts;
  return h("ul", { class: "vbars", "data-reveal": "" },
    verdictBar("man", man, total), verdictBar("woman", woman, total));
}

function vbarNote() {
  if (loading) {
    return slot("vbar-note", h("p", { class: "vbar-note is-pending", "aria-hidden": "true" },
      `Too few answers to call: ${FIG} men’s groups, ${FIG} women’s.`));
  }
  if (!sayDo) return null;
  const { man, woman } = sayDo.counts;
  return h("p", { class: "vbar-note" },
    `Too few answers to call: ${man.small_group} men’s groups, ${woman.small_group} women’s.`);
}

function renderFound() {
  return h("section", { class: "story story-found", "aria-labelledby": "found-title" },
    h("h2", { id: "found-title" }, "What we found"),
    verdictBars(),
    vbarNote());
}

// Where the numbers come from: the sample flow as one narrowing bar. Bars
// start full width and narrow to their share of everyone asked; the counts
// run down from the first figure with them. The final figure is always in
// the text (for screen readers and for no-motion); the running count beside
// it is decoration, hidden from assistive tech.
const FLOW_LABELS = {
  all_respondents: "Everyone asked",
  partnered: "Living with a partner",
  shared_known: "Said who does what",
  supporters: "Reject “he earns, she keeps house”",
};

function funnelList() {
  if (loading) {
    // The steps' names are drawn now; each count (a no-break space keeps its
    // line) and bar is held hidden in its row.
    return slot("funnel", h("ol", { class: "funnel" }, Object.values(FLOW_LABELS).map((label) =>
      h("li", { class: "funnel-step" },
        h("span", { class: "funnel-label" }, label),
        h("span", { class: "funnel-n is-pending", "aria-hidden": "true" }, "\u00a0"),
        h("div", { class: "funnel-bar is-pending", "aria-hidden": "true" })))));
  }
  const steps = sampleFlow && sampleFlow.steps;
  if (!steps) return null;
  const widths = funnelWidths(steps);
  const first = steps[0].n;
  return h("ol", { class: "funnel", "data-reveal": "" }, steps.map((s, i) => {
    const bar = h("div", { class: "funnel-bar", "aria-hidden": "true" });
    bar.style.setProperty("--w", String(widths[i]));
    return h("li", { class: "funnel-step" },
      h("span", { class: "funnel-label" }, FLOW_LABELS[s.column] || s.column),
      h("span", { class: "funnel-n" },
        h("span", { class: "sr-only" }, formatCount(s.n)),
        h("span", { class: "count", "aria-hidden": "true", "data-from": String(first),
          "data-to": String(s.n) }, formatCount(s.n))),
      bar);
  }));
}

function renderFlow() {
  return h("section", { class: "story story-flow", "aria-labelledby": "flow-title" },
    h("h2", { id: "flow-title" }, "Where the numbers come from"),
    funnelList());
}

// Find your country: one dot per country, women's share from say_do.json.
// The dots are buttons (one tab stop; arrow keys move along the scale), and
// the picked country's numbers and verdict words appear below.
let storyPick = ""; // in memory only, like the country view's pick

const dotsLead = () => h("p", {}, "By country: women in that last group whose home is shared.");
const dotsAxis = () => h("div", { class: "dots-axis", "aria-hidden": "true" },
  h("span", {}, "0%"), h("span", {}, "50%"), h("span", {}, "100%"));

function renderCountryDots() {
  const head = h("h2", { id: "dots-title" }, "Find your country");
  if (loading) {
    // How many rows the dots take depends on the data, so the chart starts
    // one row high; the legend and the picked-country box wait hidden.
    return slot("dots", h("section", { class: "story story-dots", "aria-labelledby": "dots-title" },
      head,
      dotsLead(),
      h("div", { class: "dots-chart" }, h("ul", { class: "cdots" }), dotsAxis()),
      h("p", { class: "dots-legend is-pending", "aria-hidden": "true" }, `◌ fewer than ${FIG} answers`),
      h("div", { class: "dot-detail is-pending", "aria-hidden": "true" })));
  }
  if (!sayDo) return h("section", { class: "story story-dots", "aria-labelledby": "dots-title" }, head);
  const min = sayDo.min_group;
  const sorted = [...sayDo.countries].sort((a, b) => a.woman.share - b.woman.share ||
    a.name.localeCompare(b.name));
  const detail = h("div", { class: "dot-detail", "aria-live": "polite" });

  const showDetail = () => {
    const c = sorted.find((x) => x.code === storyPick);
    if (!c) {
      detail.replaceChildren(h("p", { class: "dot-hint" }, "Pick a dot."));
      return;
    }
    const line = (sex) => h("p", { class: "dot-line" },
      h("span", { class: "dot-sex" }, SEX_LABEL[sex]),
      h("span", { class: "dot-pct" }, `${pct(c[sex].share)}%`),
      h("span", { class: "dot-verdict" }, verdictWord(c[sex], min)));
    detail.replaceChildren(h("p", { class: "dot-name" }, c.name), line("woman"), line("man"));
  };

  const lanes = sorted.map((c, i) => {
    const small = c.woman.small_group;
    const btn = h("button", {
      type: "button",
      class: small ? "cdot is-small" : "cdot",
      "aria-label": `${c.name}, women ${pct(c.woman.share)}%${small ? `, fewer than ${min}` : ""}`,
      "aria-pressed": String(c.code === storyPick),
      tabindex: (storyPick ? c.code === storyPick : i === 0) ? "0" : "-1",
      "data-code": c.code,
    });
    const lane = h("li", { class: "cdot-lane" }, btn);
    const { dx, dy } = driftFrom(i);
    lane.style.setProperty("--x", `${(c.woman.share * 100).toFixed(2)}%`);
    lane.style.setProperty("--dx", `${dx}%`);
    lane.style.setProperty("--dy", `${dy}px`);
    return lane;
  });
  const buttons = lanes.map((l) => l.firstChild);

  const dots = h("ul", { class: "cdots", "data-reveal": "", "aria-label": "Countries" }, lanes);
  dots.addEventListener("click", (e) => {
    const btn = e.target.closest(".cdot");
    if (!btn) return;
    storyPick = btn.dataset.code;
    buttons.forEach((b) => {
      b.setAttribute("aria-pressed", String(b === btn));
      b.tabIndex = b === btn ? 0 : -1;
    });
    showDetail();
  });
  dots.addEventListener("keydown", (e) => {
    const i = buttons.indexOf(document.activeElement);
    if (i === -1) return;
    const next = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1,
      Home: 0, End: buttons.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const to = buttons[Math.max(0, Math.min(buttons.length - 1, next))];
    buttons.forEach((b) => { b.tabIndex = b === to ? 0 : -1; });
    to.focus();
  });
  showDetail();

  return h("section", { class: "story story-dots", "aria-labelledby": "dots-title" },
    head,
    dotsLead(),
    h("div", { class: "dots-chart" }, dots, dotsAxis()),
    h("p", { class: "dots-legend", "aria-hidden": "true" }, `◌ fewer than ${min} answers`),
    detail);
}

// "Every country" until the count is known (and if it never is).
function ctaTitle() {
  const n = !loading && sayDo ? sayDo.countries.length : null;
  const title = h("h2", { id: "cta-title" }, n ? `All ${n} countries` : "Every country");
  return loading ? slot("cta", title) : title;
}

function renderCta() {
  return h("section", { class: "story story-cta", "aria-labelledby": "cta-title" },
    ctaTitle(),
    h("div", { class: "landing-actions" },
      // A link, not a button: it goes to another page.
      h("a", { class: "pill pill-link", href: "#/countries" }, "Explore the countries"),
      h("div", { class: "landing-links" },
        h("a", { href: "#/methods" }, "Read the analysis"))));
}

// Closing strip: quiet and still (no motion), pointing to the household tool.
function renderClosing() {
  return h("aside", { class: "closing-strip", "aria-label": "Household tool" },
    h("p", {},
      "Private tool for two to talk through who does what. Nothing stored or sent. ",
      h("a", { href: "#/tool" }, "Open the household tool")));
}

// --- Story motion (only on the landing) --------------------------------------
// Called after the landing is in the page; returns a function that undoes it.
// Scroll-driven browsers: CSS does the moving; this only lays out the dots and
// keeps the counts in step with the bars. Others: an IntersectionObserver adds
// .is-in (CSS transitions do the moving) and the counts run on a timer of the
// same duration and curve. Reduced motion: dots are laid out and nothing else.
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const scrollLinked = typeof CSS !== "undefined" && CSS.supports("animation-timeline: view()");

function startStory(root) {
  const undo = [];
  const moving = !reduceMotion.matches;
  document.documentElement.classList.toggle("motion-io", moving && !scrollLinked);

  // Dots: stack into rows so no two in a row are closer than one tap target.
  const chart = root.querySelector(".cdots");
  if (chart) {
    const lanes = [...chart.children];
    const places = lanes.map((l) => parseFloat(l.style.getPropertyValue("--x")));
    const layout = () => {
      const width = chart.clientWidth;
      if (!width) return;
      const target = parseFloat(getComputedStyle(chart).getPropertyValue("--hit-w")) || 32;
      const { rows, count } = stackRows(places, (target / width) * 100);
      lanes.forEach((l, i) => l.style.setProperty("--row", String(rows[i])));
      chart.style.setProperty("--rows", String(count));
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(chart);
    undo.push(() => ro.disconnect());
  }

  if (!moving) return () => undo.forEach((f) => f());

  const counts = [...root.querySelectorAll(".count")];
  const setCounts = (p) => counts.forEach((el) => {
    el.textContent = formatCount(countAt(Number(el.dataset.from), Number(el.dataset.to), p));
  });

  if (scrollLinked) {
    // Read the bars' own scroll progress, so the counts match them exactly.
    const funnel = root.querySelector(".funnel");
    const bar = funnel && funnel.querySelector(".funnel-step:last-child .funnel-bar");
    if (bar) {
      let frame = 0;
      // null while the scroll timeline is not yet active (first frames):
      // the counts are then left as they are.
      const sync = () => {
        const anim = bar.getAnimations()[0];
        const p = anim ? anim.effect.getComputedTiming().progress : null;
        if (p !== null && p !== undefined) setCounts(p);
      };
      const tick = () => {
        sync();
        frame = requestAnimationFrame(tick);
      };
      setCounts(0); // the page opens at the top, above the bar
      requestAnimationFrame(sync);
      const io = new IntersectionObserver(([e]) => {
        cancelAnimationFrame(frame);
        if (e.isIntersecting) tick();
      });
      io.observe(funnel);
      undo.push(() => { io.disconnect(); cancelAnimationFrame(frame); });
    }
    return () => undo.forEach((f) => f());
  }

  // Fallback: reveal once on entering the view; the hero moves on first scroll.
  const dur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--dur-3")) || 900;
  const runCounts = () => {
    const t0 = performance.now();
    const step = (now) => {
      const p = (now - t0) / dur;
      setCounts(p); // countAt eases p with the same curve as the CSS
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  setCounts(0);
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("is-in");
      io.unobserve(e.target);
      if (e.target.classList.contains("funnel")) runCounts();
    }
  }, { threshold: 0.25 });
  root.querySelectorAll("[data-reveal='']").forEach((el) => io.observe(el));
  const hero = root.querySelector(".hero");
  const onScroll = () => {
    if (window.scrollY <= 0) return;
    hero.classList.add("is-in");
    window.removeEventListener("scroll", onScroll);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  undo.push(() => { io.disconnect(); window.removeEventListener("scroll", onScroll); });
  return () => undo.forEach((f) => f());
}

// --- Country view ------------------------------------------------------------
function gapLabel() {
  return h("p", { class: "page-label" },
    "A gap in reports, not proof that partners disagree. " +
    "The men and women in this survey are different households.");
}

// Every number on this page comes from say_do.json; countries.js only orders
// and rounds it. If the file fails to load, no figures are shown.
// Page state, in memory only (never in the URL): the picked country and
// whether the full chart is open.
let pickedCountry = "";
let showAllCountries = false;

function verdictCard(sex, c, minGroup) {
  const row = (n, label) => h("div", {}, h("dt", {}, label), h("dd", { class: "verdict-n" }, String(n)));
  return h("section", { class: "card verdict-card", "aria-labelledby": `vc-${sex}` },
    h("h2", { id: `vc-${sex}` }, `${SEX_LABEL[sex]}’s reports`),
    h("dl", {},
      row(c.clear_majority, "Clear majority share"),
      row(c.clear_minority, "Clear minority share"),
      row(c.unclear, "Unclear")),
    h("p", { class: "verdict-foot" },
      `${c.ranked} countries counted; ${c.small_group} under ${minGroup} left out.`));
}

// The picked country: women's and men's shares as the filled dot and hollow
// ring with 95% CI whiskers, plus every number and the verdict in text.
function pickedCard(c, minGroup) {
  // 320 units: fits the card on a 390px phone at full scale, so 14px text
  // stays 14px (the full chart uses 358 and scrolls instead).
  const W = 320, X0 = 64, X1 = 296;
  const x = (share) => X0 + share * (X1 - X0);
  const axis = [0, 0.5, 1].flatMap((t) => [
    svg("line", { class: t === 0.5 ? "mid" : "grid", x1: x(t), x2: x(t), y1: 20, y2: 66 }),
    svg("text", { class: "tick", x: x(t), y: 14, "text-anchor": "middle" }, `${t * 100}%`),
  ]);
  const row = (sex, cy) => {
    const g = c[sex];
    return svg("g", { class: g.small_group ? "mark is-small" : "mark" },
      svg("text", { class: "name", x: 0, y: cy + 5 }, SEX_LABEL[sex]),
      svg("line", { class: "whisker", x1: x(g.ci_low), x2: x(g.ci_high), y1: cy, y2: cy }),
      svg("circle", { class: `dot-${sex}`, cx: x(g.share), cy, r: 5 }));
  };
  return h("section", { class: "card picked-card", "aria-labelledby": "picked-name" },
    h("h3", { id: "picked-name" }, c.name),
    // The text lines below carry the same numbers, so the drawing is hidden
    // from screen readers.
    svg("svg", { class: "dotplot mini", viewBox: `0 0 ${W} 72`, "aria-hidden": "true" },
      ...axis, row("woman", 34), row("man", 56)),
    h("ul", { class: "picked-lines" },
      ["woman", "man"].map((sex) => h("li", { class: c[sex].small_group ? "is-small" : null },
        resultText(c, sex, minGroup)))));
}

function renderCountries() {
  if (loading) {
    return [h("h1", {}, "Depends on who you ask"), gapLabel(),
      h("p", { class: "hint" }, "Loading the country figures…")];
  }
  if (!sayDo) {
    return [
      h("h1", {}, "Depends on who you ask"),
      gapLabel(),
      h("p", { class: "error", role: "alert" },
        "The country figures could not be loaded. Try reloading the page."),
    ];
  }
  const { counts, min_group: minGroup } = sayDo;
  const all = orderCountries([...sayDo.countries]);
  const byCode = Object.fromEntries(sayDo.countries.map((c) => [c.code, c]));

  // Flag drum (with its native <select>): redraws only the result, so focus
  // stays in the picker. The choice lives in memory, never in the URL.
  const result = h("div", { class: "picked", "aria-live": "polite" });
  const showPicked = () => result.replaceChildren(
    pickedCountry && byCode[pickedCountry] ? pickedCard(byCode[pickedCountry], minGroup) : "");
  const picker = createCountryPicker({
    id: "country-pick",
    label: "Pick a country",
    countries: pickList(sayDo.countries),
    placeholder: "Choose a country",
    value: pickedCountry,
    onChange: (code) => { pickedCountry = code; showPicked(); },
  });
  showPicked();

  // Full chart: closed by default; the toggle keeps focus.
  const chartBox = h("div", { class: "chart-scroll", id: "country-chart" });
  const toggle = h("button", { type: "button", class: "secondary chart-toggle",
    "aria-controls": "country-chart" });
  const draw = () => {
    chartBox.hidden = !showAllCountries;
    chartBox.replaceChildren(...(showAllCountries ? [dotPlot(all, minGroup)] : []));
    toggle.setAttribute("aria-expanded", String(showAllCountries));
    toggle.textContent = showAllCountries
      ? "Hide the full chart"
      : `Show all ${sayDo.countries.length} countries`;
  };
  toggle.addEventListener("click", () => { showAllCountries = !showAllCountries; draw(); });
  draw();

  return [
    h("h1", {}, "Depends on who you ask"),
    h("div", { class: "verdict-cards" },
      verdictCard("man", counts.man, minGroup),
      verdictCard("woman", counts.woman, minGroup)),
    gapLabel(),
    h("h2", {}, "Supporters in a shared household, by country"),
    chartLegend(minGroup),
    h("div", { class: "field" }, picker.element),
    result,
    toggle,
    chartBox,
    h("details", { class: "table-details" },
      h("summary", { id: "table-title" }, "The same numbers as a table"),
      dataTable(all, minGroup)),
  ];
}

// Women: filled dot. Men: hollow ring. Same ink, so shape tells them apart
// (UI brief section 3), as on the landing track.
function legendMark(kind) {
  const whisker = () => svg("line", { class: "whisker", x1: 3, x2: 25, y1: 8, y2: 8 });
  const parts = {
    woman: [whisker(), svg("circle", { class: "dot-woman", cx: 14, cy: 8, r: 4.5 })],
    man: [whisker(), svg("circle", { class: "dot-man", cx: 14, cy: 8, r: 4.5 })],
    small: [svg("g", { class: "is-small" },
      whisker(), svg("circle", { class: "dot-woman", cx: 14, cy: 8, r: 4.5 }))],
  }[kind];
  return svg("svg", { class: "legend-mark", width: 28, height: 16, viewBox: "0 0 28 16",
    "aria-hidden": "true" }, ...parts);
}

function chartLegend(minGroup) {
  const item = (kind, text) => h("li", {}, legendMark(kind), text);
  return h("ul", { class: "chart-legend" },
    item("woman", "Women, with 95% CI"),
    item("man", "Men, with 95% CI"),
    item("small", `Grey, dashed: under ${minGroup} respondents`));
}

// Plain SVG dot plot (no library: the CSP allows own-origin scripts only).
// Drawn 358 units wide so 14px text stays 14px on a 390px phone; it scales up
// on wider screens and scrolls sideways below 358px.
function dotPlot(order, minGroup) {
  const W = 358, X0 = 120, X1 = 336, TOP = 30, ROW = 30, SMALL_ROW = 42, SECTION = 34;
  const x = (share) => X0 + share * (X1 - X0);
  const rows = [];
  let y = TOP;
  for (const c of order.ranked) { rows.push({ c, top: y, small: false }); y += ROW; }
  const sectionY = order.small.length ? y : null;
  if (sectionY !== null) {
    y += SECTION;
    for (const c of order.small) { rows.push({ c, top: y, small: true }); y += SMALL_ROW; }
  }
  const plotBottom = y + 4;
  const H = plotBottom + 26;

  const axis = [0, 0.25, 0.5, 0.75, 1].flatMap((t) => [
    svg("line", { class: t === 0.5 ? "mid" : "grid", x1: x(t), x2: x(t), y1: TOP - 8, y2: plotBottom }),
    svg("text", { class: "tick", x: x(t), y: 16, "text-anchor": "middle" }, `${t * 100}%`),
    svg("text", { class: "tick", x: x(t), y: H - 6, "text-anchor": "middle" }, `${t * 100}%`),
  ]);

  // One group: CI whisker plus point. The invisible rect is a bigger hover target.
  const mark = (c, sex, cy) => {
    const g = c[sex];
    return svg("g", { class: g.small_group ? "mark is-small" : "mark" },
      svg("title", {}, groupText(c, sex, minGroup)),
      svg("rect", { class: "hit", x: x(g.ci_low) - 6, y: cy - 6,
        width: x(g.ci_high) - x(g.ci_low) + 12, height: 12 }),
      svg("line", { class: "whisker", x1: x(g.ci_low), x2: x(g.ci_high), y1: cy, y2: cy }),
      svg("circle", { class: `dot-${sex}`, cx: x(g.share), cy, r: 4.5 }));
  };

  const rowEls = rows.map(({ c, top, small }) => {
    const note = smallNote(c, minGroup);
    const [menY, womenY] = small ? [top + 13, top + 25] : [top + 10, top + 20];
    const nameClass = ["name", note && "is-small"].filter(Boolean).join(" ");
    return svg("g", {},
      svg("text", { class: nameClass, x: 0, y: small ? top + 17 : top + 20 }, c.name),
      ...(note ? [svg("text", { class: "micro", x: 0, y: top + 34 }, note.toUpperCase())] : []),
      mark(c, "man", menY),
      mark(c, "woman", womenY));
  });

  const section = sectionY === null ? [] : [
    svg("line", { class: "section-rule", x1: 0, x2: W, y1: sectionY + 8, y2: sectionY + 8 }),
    svg("text", { class: "micro", x: 0, y: sectionY + 26 }, `MEN UNDER ${minGroup}: NOT RANKED`),
  ];

  const n = order.ranked.length + order.small.length;
  return svg("svg", { class: "dotplot", viewBox: `0 0 ${W} ${H}`, width: W, height: H,
    role: "img", "aria-labelledby": "dotplot-title dotplot-desc" },
  svg("title", { id: "dotplot-title" }, "Shared households by country, men and women"),
  svg("desc", { id: "dotplot-desc" },
    `Dot plot. For each of ${n} countries, the share of men and of women whose household ` +
    "is shared, with 95% confidence intervals, sorted by men’s share. The table below " +
    "gives every number."),
  ...axis, ...section, ...rowEls);
}

function dataTable(order, minGroup) {
  const body = (countries) => countries.map((c) =>
    h("tbody", {},
      ["man", "woman"].map((sex, i) => {
        const g = c[sex];
        return h("tr", { class: g.small_group ? "is-small" : null },
          i === 0 ? h("th", { scope: "rowgroup", rowspan: "2" }, c.name) : null,
          h("td", {}, SEX_LABEL[sex]),
          h("td", { class: "num" }, `${pct(g.share)}%`),
          h("td", { class: "num" }, ciText(g)),
          h("td", { class: "num" }, g.small_group ? `${g.n} ` : String(g.n),
            g.small_group ? h("span", { class: "under" }, `under ${minGroup}`) : null));
      })));
  return h("div", { class: "table-scroll" },
    h("table", { class: "data-table", "aria-labelledby": "table-title" },
      h("thead", {}, h("tr", {},
        h("th", { scope: "col" }, "Country"),
        h("th", { scope: "col" }, "Group"),
        h("th", { scope: "col", class: "num" }, "Shared"),
        h("th", { scope: "col", class: "num" }, "95% CI"),
        h("th", { scope: "col", class: "num" }, "n"))),
      body(order.ranked),
      order.small.length ? h("tbody", {}, h("tr", {},
        h("th", { scope: "colgroup", colspan: "5", class: "table-section" },
          `Men’s group under ${minGroup} respondents: not ranked`))) : null,
      body(order.small)));
}

// --- Methods and limits (#/methods) ------------------------------------------
// A one-screen summary; the full methods are in definitions.md, linked at the
// end. The text lives in methods.js, and methods.test.js checks every number in
// it against the repo file each item cites. Links open in a new tab so the
// household tool's in-memory answers survive a look at the repo.
function repoLink(path, text = path) {
  return h("a", { href: REPO + path, target: "_blank", rel: "noopener noreferrer" }, text);
}

// A repo file (optionally with its section) or a commit.
function sourceLink({ path, where, commit }) {
  if (commit) {
    return h("a", { href: COMMIT_URL + commit, target: "_blank", rel: "noopener noreferrer" },
      `commit ${commit}`);
  }
  return repoLink(path, where ? `${path}, ${where}` : path);
}

function methodText(item) {
  const flow = item.flow
    ? `${SAMPLE_FLOW[0].n.toLocaleString("en-GB")} respondents → ` +
      `${SAMPLE_FLOW.at(-1).n.toLocaleString("en-GB")} `
    : "";
  return [
    item.lead && h("strong", {}, item.lead), item.lead && " ",
    flow + item.text, " ",
    h("span", { class: "source" }, "(",
      item.sources.flatMap((x, i) => (i ? ["; ", sourceLink(x)] : [sourceLink(x)])), ")"),
  ];
}

function renderMethods() {
  // Three cards, each with a real h2: in a row from 900px, stacked below.
  const card = (s) => {
    const List = s.id === "corrections" ? "ol" : "ul";
    const body = s.id === "basics"
      ? s.items.map((item) => h("p", {}, methodText(item)))
      : h(List, { class: "method-list" }, s.items.map((item) => h("li", {}, methodText(item))));
    return h("section", { class: "card methods-card", "aria-labelledby": `m-${s.id}` },
      h("h2", { id: `m-${s.id}` }, s.title), body);
  };

  return [
    h("h1", {}, "Methods and limits"),
    h("div", { class: "methods-grid" }, SECTIONS.map(card)),
    h("p", { class: "methods-more" }, "Full methods: ", repoLink(FULL_METHODS), " on GitHub."),
  ];
}

// --- Household tool (#/tool): setup ------------------------------------------
// The tool compares the two partners with each other only: setup asks for
// their two names and nothing else (tool.test.js checks this).
function renderIntro() {
  const nameInput = (who) =>
    h("input", {
      id: `name-${who}`,
      name: `name-${who}`,
      type: "text",
      autocomplete: "off",
      maxlength: "40",
      value: nameOf(who),
    });

  const form = h("form", { novalidate: true, onsubmit: onIntroSubmit },
    h("div", { class: "field" },
      h("label", { for: "name-A" }, "First partner's name"),
      nameInput("A")),
    h("div", { class: "field" },
      h("label", { for: "name-B" }, "Second partner's name"),
      nameInput("B")),
    errorBox(),
    h("button", { type: "submit", class: "primary" }, "Start"),
  );

  return [
    h("h1", {}, "The Hunt and the Harvest"),
    h("p", {}, "Answer alone, then see where you differ."),
    privacyLabel(),
    form,
  ];
}

function onIntroSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const nameA = form.elements["name-A"].value.trim() || "Partner A";
  const nameB = form.elements["name-B"].value.trim() || "Partner B";
  state.nameA = nameA;
  state.nameB = nameB;
  if (nameA === nameB) {
    state.error = "Please use two different names, so the results are clear.";
    render();
    app.querySelector("#name-B").focus();
    return;
  }
  state.step = 0;
  go("answer-A");
}

// --- Questions: one per screen (UI brief sections 5 and 8) -------------------
// A native range input on the shared scale, always A on the left and B on the
// right for both partners, so "me" and "my partner" never need translating.
// fromPosition() turns the slider back into that partner's own answer.
// Unanswered: the handle is shown as a dashed ring and the value reads "Not
// answered yet" until the slider is used or "a third person" is ticked.
function scaleEnds() {
  return [`Always ${state.nameA}`, "Shared", `Always ${state.nameB}`];
}

function renderAnswers(who) {
  const i = state.step;
  const q = QUESTIONS[i];
  const total = QUESTIONS.length;
  const last = i === total - 1;
  const saved = state.answers[who][q.id];
  let third = saved === "third_person";
  let touched = saved !== undefined && !third; // slider has a real answer

  const valueText = (slider) => {
    if (third) return describePosition(null, state.nameA, state.nameB);
    if (!touched) return "Not answered yet";
    return describePosition(Number(slider.value), state.nameA, state.nameB);
  };

  const output = h("p", { class: "range-value", id: "pos-value" });
  const slider = h("input", {
    id: "pos", name: "pos", type: "range", min: "0", max: "4", step: "1",
    value: touched ? String(toPosition(saved, who)) : "2",
    class: touched ? "range" : "range is-unset",
    disabled: third,
  });
  const update = () => {
    slider.classList.toggle("is-unset", !touched && !third);
    slider.disabled = third;
    const text = valueText(slider);
    slider.setAttribute("aria-valuetext", text);
    output.textContent = text;
  };
  const markTouched = () => { if (!touched) { touched = true; update(); } };
  slider.addEventListener("input", () => { touched = true; update(); });
  slider.addEventListener("click", markTouched); // a tap on the current value counts
  slider.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"]
      .includes(e.key)) markTouched();
  });
  const thirdBox = h("input", {
    type: "checkbox", id: "third", name: "third", checked: third,
    onchange: (e) => { third = e.target.checked; update(); },
  });
  update();

  const answerNow = () => (third ? "third_person" : touched ? fromPosition(Number(slider.value), who) : undefined);
  const keep = () => {
    const a = answerNow();
    if (a) state.answers[who][q.id] = a;
  };

  const back = () => {
    keep();
    if (i > 0) { state.step = i - 1; go(state.screen); }
    else go("intro");
  };
  const onSubmit = (e) => {
    e.preventDefault();
    const a = answerNow();
    if (!a) {
      state.error = "Choose an answer: move the slider, or tick “Done by a third person”.";
      render();
      app.querySelector("#pos").focus();
      return;
    }
    state.answers[who][q.id] = a;
    if (!last) { state.step = i + 1; go(state.screen); }
    else go(who === "A" ? "pass" : "reveal");
  };

  return [
    h("p", { class: "turn" }, h("span", { class: "kicker" }, "Answering now"), " ", nameOf(who)),
    h("h1", { class: "task-title" },
      h("span", { class: "step" },
        `Question ${i + 1} of ${total} · ${q.issp ? "Household task" : "Invisible work"}`),
      q.text),
    i === 0 ? h("p", { class: "hint" },
      `${nameOf(otherOf(who))} won’t see these until you’re both done.`) : null,
    h("form", { novalidate: true, onsubmit: onSubmit },
      h("label", { for: "pos", class: "range-label" }, "In your household, who does this?"),
      slider,
      h("div", { class: "range-ends", "aria-hidden": "true" }, scaleEnds().map((t) => h("span", {}, t))),
      output,
      h("label", { class: "choice", for: "third" }, thirdBox, "Done by a third person, not either of you"),
      errorBox(),
      h("div", { class: "step-nav" },
        who === "B" && i === 0 ? null
          : h("button", { type: "button", class: "secondary", onclick: back }, "Back"),
        h("button", { type: "submit", class: "primary" },
          !last ? "Next" : who === "A" ? "Done: hide my answers" : "Done: show our results"))),
    privacyLabel(),
  ];
}

function renderPass() {
  return [
    h("h1", {}, `Pass the phone to ${state.nameB}`),
    h("p", {}, `${state.nameA}'s answers are hidden.`),
    h("p", {}, `${state.nameB}, answer the same questions on your own. ` +
      "You'll both see the results at the end."),
    h("button", { type: "button", class: "primary", onclick: () => { state.step = 0; go("answer-B"); } },
      `I'm ${state.nameB}: start`),
  ];
}

function revealRows() {
  return QUESTIONS.map((q) => {
    const A = toPosition(state.answers.A[q.id], "A");
    const B = toPosition(state.answers.B[q.id], "B");
    return { q, A, B, verdict: compare(A, B) };
  });
}

function privacyReminder() {
  return h("div", { class: "note" },
    h("p", {}, "Nothing here is saved. Closing this tab clears it all."));
}

function startOverButton() {
  return h("button", {
    type: "button",
    class: "secondary",
    onclick: () => { state = freshState(); render(); },
  }, "Start over (clears all answers)");
}

function talkSection(rows) {
  const items = starters(rows.map((r) => ({ id: r.q.id, verdict: r.verdict })));
  const textOf = (id) => QUESTIONS.find((q) => q.id === id).text;
  return [
    h("h2", {}, "Things to talk about"),
    ...(items.length
      ? [
          h("p", { class: "hint" }, TALK_INTRO),
          h("ul", { class: "cards" }, items.map((s) =>
            h("li", { class: "card" },
              h("h3", {}, textOf(s.id)),
              h("p", { class: "prompt" }, s.prompt)))),
        ]
      : [h("p", { class: "hint" }, "You don't disagree on any task.")]),
    h("div", { class: "card" },
      h("h3", {}, "To finish"),
      h("p", { class: "prompt" }, CLOSING)),
  ];
}

// Reveal: one row per task with the glowing-gap track ("Phone · reveal" mockup).
// Partner A is the filled dot, partner B the hollow ring, on the same scale as
// the question slider. Every row also says its verdict and both answers in text.
const VERDICT_TEXT = { agree: "Agree", "slightly different": "Slightly different", disagree: "Disagree" };

function revealRow({ q, A, B, verdict }) {
  const say = (p) => describePosition(p, state.nameA, state.nameB);
  const both = `${state.nameA}: ${say(A)}. ${state.nameB}: ${say(B)}.`;
  const pct = (p) => (p === null ? null : p * 25);
  return h("li", { class: "reveal-row" },
    h("h3", {}, q.text),
    h("p", { class: `verdict verdict-${verdict.replace(" ", "-")}` }, VERDICT_TEXT[verdict]),
    gapTrack({ dot: pct(A), ring: pct(B), glow: verdict === "disagree",
      label: `${both} Result: ${VERDICT_TEXT[verdict]}.` }),
    h("div", { class: "track-ends", "aria-hidden": "true" }, scaleEnds().map((t) => h("span", {}, t))),
    // Same facts as the track's spoken label, so hidden from screen readers.
    h("p", { class: "says", "aria-hidden": "true" }, both));
}

function renderReveal() {
  const rows = revealRows();
  const count = (v) => rows.filter((r) => r.verdict === v).length;
  const allAgree = count("agree") === rows.length;

  return [
    h("h1", {}, allAgree ? "Where you agree" : "Where you differ"),
    privacyLabel(),
    h("p", { class: "legend", "aria-hidden": "true" },
      h("span", {}, `● ${state.nameA}`), h("span", {}, `○ ${state.nameB}`),
      h("span", {}, "The glow marks two or more steps apart.")),
    // The tool compares the two partners only; the survey figures are on the
    // landing and the analysis pages, never set against one household.
    h("p", { class: "hint" },
      "This compares the two of you in one household, not your household with the survey."),
    h("h2", {}, "Household tasks"),
    h("ul", { class: "reveal-rows" }, rows.filter((r) => r.q.issp).map(revealRow)),
    h("h2", {}, "Invisible work"),
    h("ul", { class: "reveal-rows" }, rows.filter((r) => !r.q.issp).map(revealRow)),
    ...talkSection(rows),
    h("button", { type: "button", class: "primary pill", onclick: () => go("planner") },
      "Plan who does what"),
    startOverButton(),
  ];
}

// --- Planner ---------------------------------------------------------------
// Assignments start from where the two answers agree; hours start empty.
// Raw typed text is kept in state.plan so going back to the results and
// returning keeps what was entered.

function freshPlan() {
  const assignment = {};
  for (const { q, A, B } of revealRows()) assignment[q.id] = agreedAssignment(A, B);
  return { assignment, hours: {}, paidA: "", paidB: "", mode: "household" };
}

function assignmentLabel(value) {
  return {
    A: state.nameA,
    B: state.nameB,
    shared: "Both, shared",
    alternate: "Taking turns",
    third: "Someone else (not counted)",
  }[value];
}

/** Assignment as it reads mid-sentence: "from Sam to shared". */
function inSentence(value) {
  return { A: state.nameA, B: state.nameB, shared: "shared", alternate: "taking turns" }[value];
}

function fmtHours(x) {
  return `${Number(x.toFixed(1))} h`;
}

function renderPlanner() {
  if (!state.plan) state.plan = freshPlan();
  const plan = state.plan;

  const hoursInput = (id, value, describedBy) =>
    h("input", {
      id,
      name: id,
      type: "text",
      inputmode: "decimal",
      autocomplete: "off",
      class: "hours",
      value,
      "aria-describedby": describedBy,
    });

  const taskRow = (q) =>
    h("li", { class: "card plan-task" },
      h("h3", {}, q.text),
      h("div", { class: "plan-fields" },
        h("div", {},
          h("label", { for: `assign-${q.id}` }, "Who"),
          h("select", { id: `assign-${q.id}`, name: `assign-${q.id}` },
            ["A", "B", "shared", "alternate", "third"].map((v) =>
              h("option", { value: v, selected: plan.assignment[q.id] === v }, assignmentLabel(v))))),
        h("div", {},
          h("label", { for: `hours-${q.id}` }, "Hours a week"),
          hoursInput(`hours-${q.id}`, plan.hours[q.id] ?? "", "hours-hint"))));

  const modeOption = (value, label) =>
    h("label", { class: "choice" },
      h("input", { type: "radio", name: "mode", value, checked: plan.mode === value }),
      label);

  const form = h("form", { novalidate: true, oninput: onPlanInput, onchange: onPlanInput,
    onsubmit: (e) => e.preventDefault() },
    h("p", { class: "hint", id: "hours-hint" },
      "Hours for the whole task in a normal week, for both of you together. " +
      "Empty counts as 0. Shared and taking-turns tasks count half each."),
    h("ul", { class: "cards" }, QUESTIONS.map(taskRow)),
    h("h2", {}, "Paid work (optional)"),
    h("p", { class: "hint", id: "paid-hint" },
      "Hours of paid work a week, including travel to work if you like. " +
      "Enter 0 for no paid work. Needed for both of you to compare total work."),
    h("div", { class: "plan-fields" },
      h("div", {},
        h("label", { for: "paid-A" }, state.nameA),
        hoursInput("paid-A", plan.paidA, "paid-hint")),
      h("div", {},
        h("label", { for: "paid-B" }, state.nameB),
        hoursInput("paid-B", plan.paidB, "paid-hint"))),
    h("fieldset", { class: "field plan-mode" },
      h("legend", {}, "Compare"),
      modeOption("household", "Household tasks only"),
      modeOption("total", "Paid work + household tasks")),
  );

  const result = h("section", { class: "note plan-result", "aria-labelledby": "result-heading" },
    h("h2", { id: "result-heading" }, "Result"),
    h("p", { id: "plan-summary", class: "summary", "aria-live": "polite" }),
    h("div", { id: "plan-bar" }),
    h("div", { id: "plan-suggestions" }));

  const screen = [
    h("h1", {}, "Plan who does what"),
    privacyReminder(),
    h("p", {}, "Where you both gave the same answer, “Who” is filled in from it; " +
      "everything else starts as shared. Change anything you like."),
    form,
    result,
    h("button", { type: "button", class: "secondary", onclick: () => go("reveal") },
      "Back to results"),
    startOverButton(),
  ];
  // Fill the result once the elements exist in the page.
  queueMicrotask(updatePlanResult);
  return screen;
}

function onPlanInput(e) {
  const form = e.currentTarget;
  const plan = state.plan;
  for (const q of QUESTIONS) {
    plan.assignment[q.id] = form.elements[`assign-${q.id}`].value;
    plan.hours[q.id] = form.elements[`hours-${q.id}`].value;
  }
  plan.paidA = form.elements["paid-A"].value;
  plan.paidB = form.elements["paid-B"].value;
  plan.mode = form.elements.mode.value;
  updatePlanResult();
}

/** Recompute and redraw only the result, so typing never loses focus. */
function updatePlanResult() {
  const plan = state.plan;
  const summary = app.querySelector("#plan-summary");
  const barBox = app.querySelector("#plan-bar");
  const sugBox = app.querySelector("#plan-suggestions");
  if (!summary) return;

  // Parse, and mark invalid inputs.
  const invalid = [];
  const hours = {};
  const mark = (inputId, value, label) => {
    const input = app.querySelector(`#${inputId}`);
    const bad = Number.isNaN(value);
    input.classList.toggle("invalid", bad);
    if (bad) { input.setAttribute("aria-invalid", "true"); invalid.push(label); }
    else input.removeAttribute("aria-invalid");
    return bad ? null : value;
  };
  for (const q of QUESTIONS) {
    hours[q.id] = mark(`hours-${q.id}`, parseHours(plan.hours[q.id]), q.text);
  }
  const paidA = mark("paid-A", parseHours(plan.paidA), `${state.nameA}'s paid work`);
  const paidB = mark("paid-B", parseHours(plan.paidB), `${state.nameB}'s paid work`);

  barBox.replaceChildren();
  sugBox.replaceChildren();

  if (invalid.length) {
    summary.textContent = "Hours need to be a number from 0 to 168. Check: " +
      invalid.join("; ") + ".";
    return;
  }

  const ids = QUESTIONS.map((q) => q.id);
  const l = load(ids, plan.assignment, hours);
  const g = gap(l.A, l.B, paidA, paidB, plan.mode);

  if (!g.available) {
    summary.textContent = "To compare total work, enter paid hours for both of you " +
      "(0 if one of you has no paid work).";
    return;
  }
  const what = plan.mode === "total" ? "Paid work + household tasks" : "Household tasks";
  if (g.shareA === null) {
    summary.textContent = plan.mode === "total"
      ? "No hours entered yet."
      : "Enter hours a week for some tasks to see how they split.";
    return;
  }

  const pctA = Math.round(g.shareA * 100);
  const pctB = 100 - pctA;
  const diffText = Math.abs(g.diff) < 0.05
    ? "That's even."
    : `${g.diff > 0 ? state.nameA : state.nameB} does ${fmtHours(Math.abs(g.diff))} more a week.`;
  summary.textContent =
    `${what}: ${state.nameA} ${fmtHours(g.hoursA)} a week (${pctA}%), ` +
    `${state.nameB} ${fmtHours(g.hoursB)} a week (${pctB}%). ${diffText}`;

  // Bar: names and hours as text at each end; the segments only repeat that.
  const segA = h("span", { class: "bar-a" });
  const segB = h("span", { class: "bar-b" });
  segA.style.flexGrow = String(g.hoursA); // CSSOM, allowed under the CSP
  segB.style.flexGrow = String(g.hoursB);
  barBox.append(
    h("div", { class: "bar-labels", "aria-hidden": "true" },
      h("span", {}, h("span", { class: "key key-a" }), `${state.nameA} · ${fmtHours(g.hoursA)}`),
      h("span", {}, `${state.nameB} · ${fmtHours(g.hoursB)}`, h("span", { class: "key key-b" }))),
    h("div", { class: "bar", "aria-hidden": "true" }, segA, segB));

  if (Math.abs(g.diff) < 0.05) return;
  const sug = suggestions(ids, plan.assignment, hours, paidA, paidB, plan.mode);
  const textOf = (id) => QUESTIONS.find((q) => q.id === id).text;
  sugBox.append(
    h("h3", {}, "Changes that would narrow the gap"),
    sug.length
      ? h("ol", { class: "suggestions" }, sug.map((s) =>
          h("li", {},
            `Move “${textOf(s.task)}” from ${inSentence(s.from)} to ${inSentence(s.to)}. ` +
            "The difference would go from " +
            `${fmtHours(Math.abs(s.diffBefore))} to ${fmtHours(Math.abs(s.diffAfter))} a week.`)))
      : h("p", { class: "hint" }, "No single change to one task would narrow it."));
}

// --- Start -----------------------------------------------------------------
// The country file is fetched once, from this app's own folder, before any
// choice is made, so the request reveals nothing about what you pick.
async function loadJson(path) {
  try {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    return null; // the tool still works, just without these figures
  }
}

// The landing is drawn straight away and its figures fill in (fillLanding);
// any other page opened directly waits for the data, as before. If the
// country view was opened while the data loaded, it is drawn again with it.
async function start() {
  const data = Promise.all([
    loadJson("data/country_tasks.json"),
    loadJson("data/say_do.json"),
    loadJson("data/sample_flow.json"),
  ]);
  if (routeOf(location.hash) === "/") render();
  [countryData, sayDo, sampleFlow] = await data;
  loading = false;
  const route = routeOf(location.hash);
  if (!rendered) render();
  else if (route === "/") fillLanding();
  else if (route === "/countries") render();
}

window.addEventListener("hashchange", render);
start();
