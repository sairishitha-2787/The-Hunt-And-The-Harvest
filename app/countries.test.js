import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as countries from "./countries.js";
import { ciText, groupText, orderCountries, pct, pickList, resultText, smallNote, verdictWord }
  from "./countries.js";

const data = JSON.parse(readFileSync(new URL("./data/say_do.json", import.meta.url), "utf8"));
const by = Object.fromEntries(data.countries.map((c) => [c.code, c]));

test("formatting only rounds the JSON's values", () => {
  assert.equal(pct(0.6355), "63.6");
  assert.equal(pct(0.8283), "82.8");
  assert.equal(ciText(by.DE.man), "58.4–68.4");
  assert.equal(groupText(by.IN, "woman", 50), "India, women: 48.2% (95% CI 37.5–59.1%), n = 96");
  assert.equal(groupText(by.BG, "man", 50),
    "Bulgaria, men: 56.6% (95% CI 40.2–71.7%), n = 36, fewer than 50 respondents");
});

test("ranked countries follow the JSON's men's rank, small groups go last", () => {
  const { ranked, small } = orderCountries([...data.countries]);
  assert.equal(ranked.length, 28);
  assert.deepEqual(ranked.map((c) => c.man.rank), Array.from({ length: 28 }, (_, i) => i + 1));
  for (let i = 1; i < ranked.length; i++) {
    assert.ok(ranked[i - 1].man.share >= ranked[i].man.share, "sorted by men's share");
  }
  assert.deepEqual(small.map((c) => c.code), ["PH", "BG", "SK", "HU"]);
});

test("small groups are labelled, not hidden", () => {
  assert.equal(smallNote(by.BG, 50), "Men under 50");
  assert.equal(smallNote(by.SK, 50), "Both under 50");
  assert.equal(smallNote(by.DE, 50), null);
  assert.equal(smallNote({ man: { small_group: false }, woman: { small_group: true } }, 50),
    "Women under 50");
});

test("no country is highlighted any more", () => {
  assert.equal(countries.HIGHLIGHT, undefined);
});

test("pick list: all 32 countries once, by name, codes from the JSON", () => {
  const list = pickList(data.countries);
  assert.equal(list.length, data.countries.length);
  assert.equal(new Set(list.map((c) => c.code)).size, list.length);
  assert.deepEqual(list.map((c) => c.name), [...list.map((c) => c.name)].sort((a, b) => a.localeCompare(b)));
});

test("verdict word comes from the JSON; small groups say under 50", () => {
  assert.equal(verdictWord(by.DE.man, 50), "Clear majority share");
  assert.equal(verdictWord(by.DE.woman, 50), "Unclear");
  assert.equal(verdictWord(by.SK.man, 50), "Under 50: no verdict");
  const minority = data.countries.map((c) => c.woman).find((g) => g.verdict === "clear_minority");
  assert.equal(verdictWord(minority, 50), "Clear minority share");
});

test("result text: share, CI, n and verdict, rounded only", () => {
  assert.equal(resultText(by.DE, "woman", 50), "Women: 47.8% (95% CI 42.7–52.9%), n = 411. Unclear.");
  assert.equal(resultText(by.SK, "man", 50),
    "Men: 43.9% (95% CI 29.5–59.4%), n = 47. Under 50: no verdict.");
});
