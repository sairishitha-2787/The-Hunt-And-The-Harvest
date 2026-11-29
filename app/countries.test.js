import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ciText, groupText, orderCountries, pct, smallNote } from "./countries.js";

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
