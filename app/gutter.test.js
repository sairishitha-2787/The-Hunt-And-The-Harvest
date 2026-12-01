// The desktop gutter art on #/countries and #/methods (style.css): only from
// 1100px, static, and drawn from the hero art already in img/ (no new image).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const css = readFileSync(new URL("./style.css", import.meta.url), "utf8");
const main = readFileSync(new URL("./main.js", import.meta.url), "utf8");

// The body of every @media block whose prelude matches `prelude`.
function mediaBlocks(prelude) {
  const blocks = [];
  for (const m of css.matchAll(/@media([^{]*)\{/g)) {
    if (!prelude.test(m[1])) continue;
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    while (depth && i < css.length) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}") depth--;
      i++;
    }
    blocks.push(css.slice(start, i - 1));
  }
  return blocks;
}

test("gutter art rules exist only inside min-width: 1100px media blocks", () => {
  const outside = mediaBlocks(/min-width:\s*1100px/).reduce((s, b) => s.replace(b, ""), css);
  assert.ok(css.includes(".gutter-art::before"), "no gutter art in style.css");
  assert.doesNotMatch(outside, /\.gutter-art/, "a .gutter-art rule applies below 1100px");
});

test("gutter art is static and reuses the hero image", () => {
  const art = mediaBlocks(/min-width:\s*1100px/).join("\n");
  assert.doesNotMatch(art, /animation|transition/, "gutter art must not move");
  const urls = [...art.matchAll(/url\(\s*["']?([^"')]+)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(urls)], ["img/static4-w.webp"]);
  assert.ok(existsSync(new URL("./img/static4-w.webp", import.meta.url)));
  assert.match(main, /srcset: "img\/static4-w\.webp"/, "the landing no longer uses this image");
});

test("only Countries and Methods get the gutter art", () => {
  const fn = main.match(/function mainClass\(route\) \{([\s\S]*?)\n\}/);
  assert.ok(fn, "mainClass() not found in main.js");
  const lines = fn[1].split("\n").filter((l) => l.includes("gutter-art"));
  assert.equal(lines.length, 2);
  assert.ok(lines.some((l) => l.includes('"/methods"')));
  assert.ok(lines.some((l) => l.includes('"/countries"')));
});

test("Methods panels hidden below 1440px also drop the art, so it is not downloaded", () => {
  const narrow = mediaBlocks(/min-width:\s*1100px\)\s*and\s*\(max-width:\s*1439px/).join("\n");
  const rule = narrow.match(/\.gutter-art\.wrap-wide::before[^{]*\{([^}]*)\}/);
  assert.ok(rule, "no rule hiding the Methods panels below 1440px");
  assert.match(rule[1], /content:\s*none/);
  assert.match(rule[1], /background:\s*none/, "hidden panels must not keep a background image");
});
