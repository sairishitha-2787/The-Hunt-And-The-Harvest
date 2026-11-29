// UI for the site. All state lives in the `state` variable below: nothing is
// stored in localStorage or cookies, and nothing is sent anywhere. The URL
// holds only the page name (#/, #/countries, #/methods), never an answer or a
// name. Refreshing the page clears everything.

import { ANSWERS, QUESTIONS } from "./questions.js";
import { compare, describePosition, toPosition, womanDoesIt } from "./logic.js";
import { agreedAssignment, gap, load, parseHours, suggestions } from "./planner.js";
import { CLOSING, INTRO as TALK_INTRO, starters } from "./talk.js";
import { routeOf } from "./routes.js";

const app = document.getElementById("app");

let countryData = null; // loaded once at start, whatever the user picks later

let state = freshState();

function freshState() {
  return {
    screen: "landing", // landing -> intro -> answer-A -> pass -> answer-B -> reveal <-> planner
    nameA: "",
    nameB: "",
    country: "", // code from country_tasks.json, or "" for none
    womanIs: "", // "A", "B" or "" (not said)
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

// SVG elements need their own namespace; used for decoration only.
function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  el.append(...children);
  return el;
}

const nameOf = (who) => (who === "A" ? state.nameA : state.nameB);
const otherOf = (who) => (who === "A" ? "B" : "A");

// --- Routing ---------------------------------------------------------------
// Hash routes work on static hosting with no server rules. The household tool
// lives at #/ and keeps its in-memory state while you visit the other pages.
// routeOf() lives in routes.js so it can be tested without a DOM.
const ROUTES = {
  "/": () => screens[state.screen](),
  "/countries": renderCountries,
  "/methods": renderMethods,
};

// --- Rendering -------------------------------------------------------------
const screens = {
  landing: renderLanding,
  intro: renderIntro,
  "answer-A": () => renderAnswers("A"),
  pass: renderPass,
  "answer-B": () => renderAnswers("B"),
  reveal: renderReveal,
  planner: renderPlanner,
};

function render() {
  const route = routeOf(location.hash);
  const isLanding = route === "/" && state.screen === "landing";
  app.className = isLanding ? "landing" : "wrap";
  app.replaceChildren(...ROUTES[route]());
  window.scrollTo(0, 0);
  // Move focus to the new heading so screen readers announce the new screen.
  const heading = app.querySelector("h1");
  if (heading) {
    heading.tabIndex = -1;
    heading.focus();
  }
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

// Landing: built from the "Phone · landing" mockup (desktop: "Desktop ·
// landing"). The two figures come from the summary block in
// country_tasks.json; if the file fails to load, the finding is left out
// rather than shown with numbers typed in here.
function renderLanding() {
  const s = countryData && countryData.summary;
  const art = h("div", { class: "landing-art", "aria-hidden": "true" },
    h("picture", {},
      h("source", { media: "(min-width: 900px)", srcset: "img/static4-w.webp", type: "image/webp" }),
      h("img", { src: "img/static4-p.webp", alt: "", decoding: "async" })),
    h("span", { class: "deco deco-l" }, "+"),
    h("span", { class: "deco deco-r" }, "+"),
    svg("svg", { class: "deco deco-star", viewBox: "0 0 24 24", fill: "none",
      stroke: "currentColor", "stroke-width": "1.2" },
      svg("path", { d: "M12 2l2.9 6.9 7.1.6-5.4 4.7 1.7 7.3L12 17.8 5.7 21.5l1.7-7.3L2 9.5l7.1-.6z" })));

  const text = h("div", { class: "landing-text" },
    h("div", { class: "kickers" },
      h("span", { class: "kicker" }, s ? `ISSP · ${s.n_countries} countries` : "ISSP 2022"),
      h("span", { class: "kicker" }, "Fieldwork 2021–25")),
    h("h1", {}, "The Hunt", h("br"), "and the Harvest"),
    h("p", { class: "lede" },
      "Two partners each say who does what at home, then see where your answers differ, " +
      (s ? `next to what a ${s.n_countries}-country survey found.` : "next to what an international survey found.")));

  const bottom = h("div", { class: "landing-bottom" },
    s ? renderFinding(s) : null,
    h("div", { class: "landing-actions" },
      h("button", { type: "button", class: "primary pill", onclick: () => go("intro") },
        "Try it together"),
      h("div", { class: "landing-links" },
        h("a", { href: "#/countries" }, "Read the analysis"),
        privacyLabel())));

  return [art, h("div", { class: "landing-inner" }, text, bottom)];
}

function renderFinding(s) {
  const women = Math.round(s.women_pct_mean);
  const men = Math.round(s.men_pct_mean);
  const track = h("div", {
    class: "track",
    role: "img",
    "aria-label": "Gap between the share of women and the share of men saying the woman " +
      `usually looks after sick family. ${women} percent of women, ${men} percent of men.`,
  },
  h("div", { class: "track-rule" }),
  [0, 1, 2, 3, 4].map(() => h("div", { class: "track-tick" })),
  h("div", { class: "track-gap" }),
  h("div", { class: "track-ring" }),
  h("div", { class: "track-dot" }));
  // CSSOM, not a style attribute: allowed under style-src 'self'.
  track.style.setProperty("--women", `${s.women_pct_mean}%`);
  track.style.setProperty("--men", `${s.men_pct_mean}%`);

  return h("section", { class: "finding", "aria-labelledby": "finding-title" },
    h("h2", { class: "kicker finding-panel-kicker", id: "finding-title" }, "What the survey found"),
    h("div", { class: "finding-figures" },
      h("div", {},
        h("p", { class: "figure-num" }, `${women}%`),
        h("p", { class: "figure-caption" }, "of women say the woman usually looks after sick family")),
      h("div", { class: "figure-men" },
        h("p", { class: "figure-num" }, `${men}%`),
        h("p", { class: "figure-caption" }, "of men say so"))),
    track,
    h("div", { class: "track-ends", "aria-hidden": "true" }, h("span", {}, "0%"), h("span", {}, "100%")),
    h("p", { class: "finding-note" }, "● women report   ○ men report   The glow is the gap."),
    h("p", { class: "finding-note" },
      "Looking after sick family, average across countries. Men and women here are different households."));
}

// --- Placeholder pages (built in Sessions 5b and 5c) ------------------------
function pageNav(current) {
  const links = [["#/", "The household tool"], ["#/countries", "Country view"], ["#/methods", "Methods and limits"]];
  return h("nav", { class: "page-nav", "aria-label": "Pages" },
    links.filter(([href]) => href !== current).map(([href, label]) => h("a", { href }, label)));
}

function renderCountries() {
  return [
    h("h1", {}, "Depends on who you ask"),
    h("p", { class: "page-label" },
      "A gap in reports, not proof that partners disagree. " +
      "The men and women in this survey are different households."),
    h("p", {}, "This page is being built. It will show, for each country, how partnered men " +
      "and women describe who does the housework, with confidence intervals and a data table."),
    pageNav("#/countries"),
  ];
}

function renderMethods() {
  return [
    h("h1", {}, "Methods and limits"),
    h("p", {}, "This page is being built. It will cover the data, the definitions fixed " +
      "before any result, the weights, the caveats, the sensitivity checks, and what I got wrong."),
    pageNav("#/methods"),
  ];
}

function renderIntro() {
  const womanLabelA = h("span", {}, state.nameA || "Partner A");
  const womanLabelB = h("span", {}, state.nameB || "Partner B");

  const nameInput = (who) =>
    h("input", {
      id: `name-${who}`,
      name: `name-${who}`,
      type: "text",
      autocomplete: "off",
      maxlength: "40",
      value: nameOf(who),
      oninput: (e) => {
        const label = who === "A" ? womanLabelA : womanLabelB;
        label.textContent = e.target.value.trim() || `Partner ${who}`;
      },
    });

  const countrySelect = h(
    "select",
    { id: "country", name: "country", disabled: !countryData },
    h("option", { value: "" }, countryData ? "No country" : "Country figures unavailable"),
    countryData
      ? Object.entries(countryData.countries).map(([code, c]) =>
          h("option", { value: code, selected: code === state.country }, c.name))
      : [],
  );

  const womanOption = (value, label) =>
    h("label", { class: "choice" },
      h("input", { type: "radio", name: "woman", value, checked: state.womanIs === value }),
      label);

  const form = h("form", { novalidate: true, onsubmit: onIntroSubmit },
    h("div", { class: "field" },
      h("label", { for: "name-A" }, "First partner's name"),
      nameInput("A")),
    h("div", { class: "field" },
      h("label", { for: "name-B" }, "Second partner's name"),
      nameInput("B")),
    h("div", { class: "field" },
      h("label", { for: "country" }, "Country (optional)"),
      h("p", { class: "hint", id: "country-hint" },
        "Shows how partnered men and women there answered the same six survey questions."),
      countrySelect),
    h("fieldset", { class: "field" },
      h("legend", {}, "Which of you is the woman? (optional)"),
      h("p", { class: "hint" },
        "Only used to line your answers up with the survey's “the woman does it” figures."),
      womanOption("", "Prefer not to say / doesn't apply"),
      womanOption("A", womanLabelA),
      womanOption("B", womanLabelB)),
    errorBox(),
    h("button", { type: "submit", class: "primary" }, "Start"),
  );
  countrySelect.setAttribute("aria-describedby", "country-hint");

  return [
    h("h1", {}, "The Hunt and the Harvest"),
    h("p", {}, "Each of you says, separately, who does ten everyday household tasks. " +
      "Then you see where you agree and where you don't."),
    h("div", { class: "note" },
      h("h2", {}, "Privacy"),
      h("p", {}, "Nothing leaves this phone. Your answers are not saved or sent anywhere; " +
        "refreshing the page clears them.")),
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
  state.country = form.elements.country.value;
  state.womanIs = form.elements.woman.value;
  if (nameA === nameB) {
    state.error = "Please use two different names, so the results are clear.";
    render();
    app.querySelector("#name-B").focus();
    return;
  }
  go("answer-A");
}

function renderAnswers(who) {
  const mine = state.answers[who];
  const fieldset = (q, i) => {
    const legendId = `q-${q.id}-legend`;
    return h("fieldset", { class: "question", id: `q-${q.id}` },
      h("legend", { id: legendId }, h("span", { class: "qnum" }, `${i + 1}.`), " ", q.text),
      ANSWERS.map((a) =>
        h("label", { class: "choice" },
          h("input", {
            type: "radio",
            name: q.id,
            value: a.value,
            checked: mine[q.id] === a.value,
          }),
          a.label)),
    );
  };

  const issp = QUESTIONS.filter((q) => q.issp);
  const invisible = QUESTIONS.filter((q) => !q.issp);

  return [
    h("h1", {}, `${nameOf(who)}'s answers`),
    privacyLabel(),
    h("p", {}, `Answer on your own. ${nameOf(otherOf(who))} won't see these until you've both finished.`),
    h("p", { class: "hint" }, "“Me” means you, ", nameOf(who),
      "; “my partner” means ", nameOf(otherOf(who)), "."),
    h("form", { novalidate: true, onsubmit: (e) => onAnswersSubmit(e, who) },
      h("h2", {}, "Household tasks"),
      h("p", { class: "hint" }, "The same six questions as the ISSP 2022 survey: in your household, who does this?"),
      issp.map((q) => fieldset(q, QUESTIONS.indexOf(q))),
      h("h2", {}, "Invisible work"),
      h("p", { class: "hint" }, "Tasks that are easy to overlook. Not in the survey, so no country figures."),
      invisible.map((q) => fieldset(q, QUESTIONS.indexOf(q))),
      errorBox(),
      h("button", { type: "submit", class: "primary" },
        who === "A" ? "Done: hide my answers" : "Done: show our results"),
    ),
  ];
}

function onAnswersSubmit(e, who) {
  e.preventDefault();
  const form = e.target;
  const answers = {};
  const missing = [];
  for (const q of QUESTIONS) {
    const value = form.elements[q.id].value;
    if (value) answers[q.id] = value;
    else missing.push(q);
  }
  state.answers[who] = answers;
  if (missing.length) {
    const n = missing.length;
    state.error = `${n} question${n === 1 ? "" : "s"} still need${n === 1 ? "s" : ""} an answer: ` +
      missing.map((q) => q.text).join("; ") + ".";
    render();
    for (const q of missing) app.querySelector(`#q-${q.id}`).classList.add("missing");
    app.querySelector(`#q-${missing[0].id} input`).focus();
    return;
  }
  go(who === "A" ? "pass" : "reveal");
}

function renderPass() {
  return [
    h("h1", {}, `Pass the phone to ${state.nameB}`),
    h("p", {}, `${state.nameA}'s answers are hidden.`),
    h("p", {}, `${state.nameB}, answer the same questions on your own. ` +
      "You'll both see the results at the end."),
    h("button", { type: "button", class: "primary", onclick: () => go("answer-B") },
      `I'm ${state.nameB}: start`),
  ];
}

function countryLines(q, A, B) {
  if (!q.issp || !state.country || !countryData) return null;
  const c = countryData.countries[state.country];
  const t = c.tasks[q.id];
  if (t.men_pct === null || t.women_pct === null) {
    return h("p", { class: "country" },
      `Too few survey respondents in ${c.name} to show figures for this task.`);
  }
  const lines = [
    h("p", { class: "country" },
      `In ${c.name}, ${fmtPct(t.men_pct)} of partnered men and ${fmtPct(t.women_pct)} ` +
      "of partnered women say the woman always or usually does this."),
  ];
  if (state.womanIs) {
    const says = (who, pos) => {
      const w = womanDoesIt(pos, state.womanIs);
      if (w === null) return `${nameOf(who)}: a third person does it (left out of the survey figure)`;
      return `${nameOf(who)}: ${w ? "yes" : "no"}`;
    };
    lines.push(h("p", { class: "country" },
      "Does your answer count as “the woman does it”? ",
      `${says("A", A)}. ${says("B", B)}.`));
  }
  return lines;
}

function fmtPct(x) {
  return `${Math.round(x)}%`;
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

function renderReveal() {
  const rows = revealRows();
  const count = (v) => rows.filter((r) => r.verdict === v).length;

  const tagClass = { agree: "tag", "slightly different": "tag tag-slight", disagree: "tag tag-disagree" };
  const tagText = { agree: "Agree", "slightly different": "Slightly different", disagree: "Disagree" };

  const card = ({ q, A, B, verdict }) =>
    h("li", { class: "card" },
      h("div", { class: "card-head" },
        h("h3", {}, q.text),
        h("span", { class: tagClass[verdict] }, tagText[verdict])),
      h("dl", {},
        h("div", {}, h("dt", {}, `${state.nameA} says`),
          h("dd", {}, describePosition(A, state.nameA, state.nameB))),
        h("div", {}, h("dt", {}, `${state.nameB} says`),
          h("dd", {}, describePosition(B, state.nameA, state.nameB)))),
      countryLines(q, A, B));

  const country = state.country && countryData ? countryData.countries[state.country] : null;

  return [
    h("h1", {}, "Your results"),
    privacyLabel(),
    privacyReminder(),
    h("p", { class: "summary" },
      `Agree on ${count("agree")}, slightly different on ${count("slightly different")}, ` +
      `disagree on ${count("disagree")} of ${rows.length} tasks.`),
    h("p", { class: "hint" },
      "“Slightly different” means one step apart, for example “usually” vs “always”, " +
      "or “about equal” vs “usually”. Two or more steps apart is “disagree”."),
    h("h2", {}, "Household tasks"),
    h("ul", { class: "cards" }, rows.filter((r) => r.q.issp).map(card)),
    h("h2", {}, "Invisible work"),
    h("ul", { class: "cards" }, rows.filter((r) => !r.q.issp).map(card)),
    country
      ? h("p", { class: "hint" },
          `Country figures: ISSP 2022 (ZA10000 v2.0.0), weighted, ${country.name}. ` +
          "Men and women in the survey come from different households, so the figures " +
          "compare how men and women describe their homes, not couples' agreement. " +
          "Answers of “done by a third person” are left out.")
      : null,
    ...talkSection(rows),
    h("button", { type: "button", class: "primary", onclick: () => go("planner") },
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
async function start() {
  try {
    const res = await fetch("data/country_tasks.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    countryData = await res.json();
  } catch {
    countryData = null; // the tool still works, just without country figures
  }
  render();
}

window.addEventListener("hashchange", render);
start();
