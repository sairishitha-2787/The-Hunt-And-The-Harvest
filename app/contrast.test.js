// WCAG contrast check for every text-colour pair the app uses.
// Reads the colour tokens from :root in style.css, so changing a token there
// is enough to make this fail. Add a pair to TEXT_PAIRS whenever text in one
// token is placed on a background in another.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const MIN_RATIO = 4.5; // WCAG 2.1 AA, normal-size text
const MIN_NON_TEXT = 3; // WCAG 2.1 AA 1.4.11, borders that carry meaning

// [text token, background token] (UI brief section 3)
const TEXT_PAIRS = [
  ["--text", "--bg"], // body and headings
  ["--muted", "--bg"], // labels, captions, privacy label
  ["--accent", "--bg"], // links
  ["--btn-text", "--btn-bg"], // primary button, "Disagree" tag
];

// [border/indicator token, background token]
const NON_TEXT_PAIRS = [
  ["--line", "--bg"], // panel borders, track rule
  ["--accent", "--bg"], // focus ring, selected choice
  ["--muted", "--bg"], // "clear minority" segment of the landing's verdict bars
];

function rootTokens(css) {
  const root = css.match(/:root\s*\{([^}]*)\}/);
  if (!root) throw new Error("No :root block in style.css");
  const tokens = {};
  for (const [, name, value] of root[1].matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\b/g)) {
    tokens[name] = value;
  }
  return tokens;
}

function luminance(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("contrast() matches known values", () => {
  assert.equal(contrast("#000000", "#ffffff").toFixed(2), "21.00");
  assert.equal(contrast("#777777", "#ffffff").toFixed(2), "4.48");
});

const tokens = rootTokens(readFileSync(new URL("./style.css", import.meta.url), "utf8"));

function below(pairs, min) {
  const failures = [];
  for (const [fg, bg] of pairs) {
    assert.ok(tokens[fg], `${fg} is not defined in :root`);
    assert.ok(tokens[bg], `${bg} is not defined in :root`);
    const ratio = contrast(tokens[fg], tokens[bg]);
    if (ratio < min) failures.push(`${fg} ${tokens[fg]} on ${bg} ${tokens[bg]}: ${ratio.toFixed(2)}:1`);
  }
  return failures;
}

test(`every text-colour pair is at least ${MIN_RATIO}:1`, () => {
  const failures = below(TEXT_PAIRS, MIN_RATIO);
  assert.deepEqual(failures, [], `Below ${MIN_RATIO}:1:\n${failures.join("\n")}`);
});

test(`every meaningful border is at least ${MIN_NON_TEXT}:1`, () => {
  const failures = below(NON_TEXT_PAIRS, MIN_NON_TEXT);
  assert.deepEqual(failures, [], `Below ${MIN_NON_TEXT}:1:\n${failures.join("\n")}`);
});

test("contrast ratios match the UI brief (section 3)", () => {
  const r = (fg, bg) => Number(contrast(tokens[fg], tokens[bg]).toFixed(1));
  assert.equal(r("--text", "--bg"), 18.3);
  assert.equal(r("--muted", "--bg"), 9.6);
  assert.equal(r("--accent", "--bg"), 9.5);
  assert.equal(r("--line", "--bg"), 5.9);
  assert.equal(r("--btn-text", "--btn-bg"), 18.6);
});
