// The household tool compares two partners in one household with each other,
// never with the survey: no country, and no question about which partner is
// the woman. The tool's code has no DOM-free module of its own, so this reads
// its part of main.js (from setup to the start-up code) and its state.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const main = readFileSync(new URL("./main.js", import.meta.url), "utf8");

function between(start, end) {
  const a = main.indexOf(start);
  const b = main.indexOf(end, a);
  assert.ok(a !== -1 && b !== -1, `markers not found: ${start} / ${end}`);
  return main.slice(a, b);
}

const tool = between("// --- Household tool (#/tool): setup", "// --- Start");
const state = between("function freshState()", "\n}");

test("the tool's code has no country comparison", () => {
  for (const [name, code] of [["tool screens", tool], ["freshState", state]]) {
    assert.doesNotMatch(code, /countr/i, `${name} mentions a country`);
    assert.doesNotMatch(code, /countryData|createCountryPicker|pickList/, name);
  }
});

test("setup asks for names only, not which partner is the woman", () => {
  for (const [name, code] of [["tool screens", tool], ["freshState", state]]) {
    assert.doesNotMatch(code, /womanIs|womanDoesIt|name: "woman"|is the woman/, name);
  }
  const setup = between("function renderIntro()", "function onIntroSubmit");
  // One named field, used twice (partner A and B): `name-${who}`.
  assert.equal((setup.match(/\bname: /g) || []).length, 1, "setup has a field other than the names");
  assert.match(setup, /name: `name-\$\{who\}`/);
});

test("the reveal says it compares two people, not a household with the survey", () => {
  assert.match(tool, /compares the two of you in one household, not your household with the survey/);
});
