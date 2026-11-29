import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { SAMPLE_FLOW, SECTIONS } from "./methods.js";

const repoFile = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(repoFile(path), "utf8");

// "45,762" -> "45762", so a number matches however thousands are written.
const dropThousands = (s) => s.replace(/(\d),(?=\d{3}(?!\d))/g, "$1");

// Numbers as written in page text. Digits glued to letters (v6, ZA10000, Q1f,
// v2.0.0) are names, not figures, and are skipped.
function numbersIn(text) {
  return dropThousands(text).match(/(?<![A-Za-z_\d.])\d+(?:\.\d+)?/g) || [];
}

function appearsIn(number, sourceText) {
  const escaped = number.replace(".", "\\.");
  return new RegExp(`(?<![\\d.])${escaped}(?!\\d|\\.\\d)`).test(sourceText);
}

// Every block of page text with the sources it cites.
function blocks() {
  const out = [];
  for (const s of SECTIONS) {
    const sectionSources = s.sources || [];
    if (s.intro) out.push({ where: `${s.id} intro`, text: s.intro, sources: sectionSources });
    if (s.table) {
      out.push({ where: `${s.id} table`, text: s.table.rows.flat().join(" "),
        sources: s.items[0].sources });
    }
    for (const item of [...(s.items || []), ...((s.later && s.later.items) || [])]) {
      out.push({ where: `${s.id}: ${item.lead || item.text.slice(0, 40)}`,
        text: `${item.lead || ""} ${item.text}`, sources: item.sources });
    }
  }
  return out;
}

// Sources are repo files ({ path }) or commits ({ commit }). Numbers are checked
// against the files, so every item must cite at least one file.
const files = (sources) => sources.filter((x) => x.path);

test("every cited source file exists in the repo", () => {
  const paths = new Set(blocks().flatMap((b) => files(b.sources).map((x) => x.path)));
  for (const s of SECTIONS) for (const x of s.sources || []) paths.add(x.path);
  for (const path of paths) assert.ok(existsSync(repoFile(path)), `missing: ${path}`);
});

test("every item names at least one source", () => {
  for (const b of blocks()) {
    if (b.where.endsWith("intro")) continue; // section intros reuse the section's sources
    assert.ok(files(b.sources).length > 0, `no source file: ${b.where}`);
  }
});

test("every number on the page appears in a file the item cites", () => {
  const failures = [];
  for (const b of blocks()) {
    if (files(b.sources).length === 0) continue;
    const sourceText = dropThousands(files(b.sources).map((x) => read(x.path)).join("\n"));
    for (const n of numbersIn(b.text)) {
      if (!appearsIn(n, sourceText)) failures.push(`${n} in "${b.where}"`);
    }
  }
  assert.deepEqual(failures, []);
});

test("sample flow matches the TOTAL row of results/sample_flow.csv", () => {
  const [header, ...rows] = read("results/sample_flow.csv").trim().split(/\r?\n/);
  const cols = header.split(",");
  const total = rows.map((r) => r.split(",")).find((r) => r[0] === "TOTAL");
  assert.equal(SAMPLE_FLOW[0].column, cols[1], "starts with all respondents");
  assert.equal(SAMPLE_FLOW.at(-1).column, cols.at(-1), "ends with supporters");
  for (const step of SAMPLE_FLOW) {
    assert.equal(step.n, Number(total[cols.indexOf(step.column)]), step.column);
  }
});

test("sample flow only ever shrinks", () => {
  for (let i = 1; i < SAMPLE_FLOW.length; i++) {
    assert.ok(SAMPLE_FLOW[i].n <= SAMPLE_FLOW[i - 1].n, SAMPLE_FLOW[i].column);
  }
});

test("the number checker catches a number that is not in the source", () => {
  const def = dropThousands(read("definitions.md"));
  assert.ok(appearsIn("45762", def));
  assert.ok(appearsIn("21.3", def));
  assert.ok(!appearsIn("45763", def));
  assert.ok(!appearsIn("21.4", def));
  assert.deepEqual(numbersIn("v6 and ZA10000 v2.0.0, 45,762 and 0.44–0.53"),
    ["45762", "0.44", "0.53"]);
});

// Skipped where git history is not available (e.g. a shallow CI checkout).
test("cited commits exist in git history", (t) => {
  const commits = blocks().flatMap((b) => b.sources.filter((x) => x.commit).map((x) => x.commit));
  const has = (ref) => {
    try {
      execFileSync("git", ["cat-file", "-e", `${ref}^{commit}`],
        { cwd: new URL("..", import.meta.url), stdio: "ignore" });
      return true;
    } catch { return false; }
  };
  if (!has("HEAD")) return t.skip("no git history");
  const shallow = execFileSync("git", ["rev-parse", "--is-shallow-repository"],
    { cwd: new URL("..", import.meta.url), encoding: "utf8" }).trim();
  if (shallow === "true") return t.skip("shallow clone: older commits not fetched");
  for (const hash of commits) assert.ok(has(hash), `unknown commit: ${hash}`);
});
