import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { ROW_PX, drumSupported, fold, keyIndex, typeAhead } from "./country-picker.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const sayDo = JSON.parse(read("./data/say_do.json"));
const tasks = JSON.parse(read("./data/country_tasks.json"));

test("rows are 44px", () => assert.equal(ROW_PX, 44));

test("keyIndex: arrows, Home/End, PageUp/PageDown, clamped; other keys null", () => {
  assert.equal(keyIndex("ArrowDown", 0, 33), 1);
  assert.equal(keyIndex("ArrowUp", 0, 33), 0);
  assert.equal(keyIndex("ArrowDown", 32, 33), 32);
  assert.equal(keyIndex("Home", 17, 33), 0);
  assert.equal(keyIndex("End", 3, 33), 32);
  assert.equal(keyIndex("PageDown", 30, 33), 32);
  assert.equal(keyIndex("PageUp", 2, 33), 0);
  assert.equal(keyIndex("a", 2, 33), null);
  assert.equal(keyIndex("Enter", 2, 33), null);
});

test("fold: case and accents ignored", () => {
  assert.equal(fold("Česko"), "cesko");
  assert.equal(fold("ÍSLAND"), "island");
});

test("typeAhead: prefix match, wraps, repeated letter cycles, no match is -1", () => {
  const names = ["Choose a country", "Slovakia", "Slovenia", "South Africa", "Spain", "Sweden"];
  assert.equal(typeAhead(names, "s", 0), 1);
  assert.equal(typeAhead(names, "s", 1), 2);         // next S
  assert.equal(typeAhead(names, "ss", 2), 3);        // "ss" cycles S names
  assert.equal(typeAhead(names, "sp", 0), 4);
  assert.equal(typeAhead(names, "slove", 1), 2);
  assert.equal(typeAhead(names, "s", 5), 1);         // wraps past the end
  assert.equal(typeAhead(names, "slo", 1), 1);       // longer query keeps a matching row
  assert.equal(typeAhead(names, "x", 0), -1);
  assert.equal(typeAhead(names, "", 0), -1);
});

test("drum is not attempted where CSS.supports is missing (Node)", () => {
  assert.equal(drumSupported(), false);
});

test("a flag exists for every country on both pages, and the licence is included", () => {
  const codes = new Set([...sayDo.countries.map((c) => c.code), ...Object.keys(tasks.countries)]);
  for (const code of codes) {
    assert.ok(existsSync(new URL(`./flags/${code.toLowerCase()}.svg`, import.meta.url)), code);
  }
  assert.match(read("./flags/LICENSE"), /MIT License/);
});

test("flags are plain images: no scripts, handlers or external links", () => {
  const dir = new URL("./flags/", import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".svg"))) {
    const svg = read(`./flags/${f}`);
    assert.doesNotMatch(svg, /<script|\son\w+\s*=|javascript:|<foreignObject|href="(?!#)/i, f);
  }
});
