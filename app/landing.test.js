// The landing does not wait for its data files. Renders the real landing
// (main.js) on the fake DOM with the three files held back, and checks that
// its text and layout are drawn at once with no figures in them; that the
// figures fill in from the files when they arrive, without redrawing the
// page; and that when the files fail the figures are left out, never typed in.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Element_, Text_, installDom } from "./fake-dom.js";

const read = (path) => JSON.parse(readFileSync(new URL(`./${path}`, import.meta.url), "utf8"));
const say = read("data/say_do.json");
const summary = read("data/country_tasks.json").summary;
const flow = read("data/sample_flow.json");

const STRAY = /\b(null|undefined|false|NaN)\b|\[object Object\]/;
// The only numbers the landing may show without its data: fixed facts and
// the axis of the dots chart.
const FIXED = ["Fieldwork 2021–25", "0%", "50%", "100%"];

const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0)); };

// Opens #/ with fetch() held: nothing arrives until release() is called.
async function openLanding(tag) {
  const waiting = [];
  const fetch = (path) => new Promise((resolve) => waiting.push({ path, resolve }));
  installDom({ hash: "#/", fetch });
  await import(`./main.js?${tag}`); // a fresh copy of main.js for each landing
  await settle();
  const release = async (ok) => {
    for (const { path, resolve } of waiting.splice(0)) {
      resolve(ok ? { ok: true, json: async () => read(path) } : { ok: false, status: 503 });
    }
    await settle();
  };
  return { app: document.getElementById("app"), waiting, release };
}

// Text a reader can see: leaves out parts that are hidden while they wait.
function visibleText(el, out = []) {
  for (const n of el.childNodes) {
    if (n instanceof Text_) out.push(n.data);
    else if (n instanceof Element_ && !n.hidden && !n.classList.contains("is-pending")) visibleText(n, out);
  }
  return out;
}
const numbersIn = (el) => visibleText(el).filter((t) => /\d/.test(t));
const text = (el, sel) => el.querySelector(sel)?.textContent ?? null;
const headings = (el) => el.querySelectorAll("h2").map((h2) => h2.textContent);

const ok = await openLanding("ok");
const firstH1 = ok.app.querySelector("h1");
const early = {
  waiting: ok.waiting.length,
  h1: firstH1?.textContent,
  headings: headings(ok.app),
  numbers: numbersIn(ok.app),
  parts: [".finding", ".vseg", ".cdot", ".count"].filter((s) => ok.app.querySelector(s)),
  slots: ok.app.querySelectorAll(".slot").length,
};
await ok.release(true);

test("the landing draws its text before the data arrives, with no figures", () => {
  assert.equal(early.waiting, 3, "all three data files should still be on their way");
  assert.equal(early.h1, "The Huntand the Harvest");
  for (const h2 of ["What we found", "Where the numbers come from", "Find your country"]) {
    assert.ok(early.headings.includes(h2), `missing heading: ${h2}`);
  }
  assert.ok(early.slots > 0, "the parts made from data should be waiting in slots");
  assert.deepEqual(early.parts, [], "a part made from data was drawn without it");
  assert.deepEqual(early.numbers.filter((t) => !FIXED.includes(t)), [],
    "a number was shown before the data arrived");
});

test("the figures fill in from the files, without redrawing the page", () => {
  const app = ok.app;
  assert.equal(app.querySelector("h1"), firstH1, "the page was drawn again instead of filled in");
  assert.equal(app.querySelectorAll(".slot").length, 0);
  assert.equal(app.querySelectorAll(".is-pending").length, 0);
  assert.equal(text(app, ".kicker"), `ISSP · ${summary.n_countries} countries`);
  const finding = text(app, ".finding");
  assert.ok(finding.includes(`${Math.round(summary.women_pct_mean)}%`));
  assert.ok(finding.includes(`${Math.round(summary.men_pct_mean)}%`));
  const keys = app.querySelectorAll(".vbar-key").map((k) => k.textContent);
  assert.ok(keys[0].includes(`${say.counts.man.clear_majority} clear majority`));
  assert.ok(keys[1].includes(`${say.counts.woman.unclear} unclear`));
  assert.ok(text(app, ".vbar-note").includes(`${say.counts.man.small_group} men’s groups`));
  assert.equal(app.querySelectorAll(".vseg").length, 6);
  assert.equal(app.querySelectorAll(".count").length, flow.steps.length);
  assert.equal(app.querySelectorAll(".cdot").length, say.countries.length);
  assert.equal(text(app, ".dots-legend"), `◌ fewer than ${say.min_group} answers`);
  assert.equal(text(app, "#cta-title"), `All ${say.countries.length} countries`);
  assert.deepEqual(visibleText(app).filter((t) => STRAY.test(t)), []);
});

const bad = await openLanding("fail");
await bad.release(false);

test("when the files fail, the figures are left out, never typed in", () => {
  const app = bad.app;
  assert.equal(app.querySelectorAll(".slot").length, 0);
  assert.equal(app.querySelectorAll(".is-pending").length, 0);
  for (const sel of [".finding", ".vbars", ".vbar-note", ".funnel", ".cdots", ".dots-legend"]) {
    assert.equal(app.querySelector(sel), null, `${sel} was drawn without its data`);
  }
  assert.equal(text(app, ".kicker"), "ISSP 2022");
  assert.equal(text(app, "#cta-title"), "Every country");
  for (const h2 of ["What we found", "Where the numbers come from", "Find your country"]) {
    assert.ok(headings(app).includes(h2), `missing heading: ${h2}`);
  }
  assert.deepEqual(numbersIn(app).filter((t) => ![...FIXED, "ISSP 2022"].includes(t)), []);
  assert.deepEqual(visibleText(app).filter((t) => STRAY.test(t)), []);
});
