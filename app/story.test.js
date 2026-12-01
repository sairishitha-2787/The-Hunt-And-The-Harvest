import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  EASE, clamp01, countAt, countSteps, cubicBezier, driftFrom, ease, formatCount, funnelWidths,
  heroMarks, lerp, stackRows, stackSegments,
} from "./story.js";

const close = (a, b, tol = 1e-4) => assert.ok(Math.abs(a - b) < tol, `${a} is not close to ${b}`);

test("the one easing curve matches --ease in style.css", () => {
  const css = readFileSync(new URL("./style.css", import.meta.url), "utf8");
  const m = css.match(/--ease:\s*cubic-bezier\(([^)]*)\)/);
  assert.ok(m, "--ease is not defined in style.css");
  assert.deepEqual(m[1].split(",").map(Number), EASE);
  // Only that curve and the three durations: no other timing in the CSS.
  assert.equal(css.match(/cubic-bezier\(/g).length, 1, "a second cubic-bezier() in style.css");
  assert.doesNotMatch(css, /(?<![-\w])(ease|ease-in|ease-out|ease-in-out|linear)(?![-\w(])/);
  const durations = [...css.matchAll(/--dur-(\d):\s*(\d+)ms/g)].map((d) => d[1]);
  assert.deepEqual(durations, ["1", "2", "3"]);
  assert.doesNotMatch(css.replace(/--dur-\d:\s*\d+ms/g, ""), /\b\d+m?s\b(?![-\w])/,
    "a duration that is not one of --dur-1..3");
});

test("no looping animation in style.css", () => {
  const css = readFileSync(new URL("./style.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /infinite|animation-iteration-count/);
});

test("cubicBezier matches known points", () => {
  const linear = cubicBezier(0, 0, 1, 1);
  for (const x of [0, 0.1, 0.5, 0.9, 1]) close(linear(x), x);
  // CSS "ease" = cubic-bezier(.25, .1, .25, 1): 0.5 -> 0.8024 (browser value).
  close(cubicBezier(0.25, 0.1, 0.25, 1)(0.5), 0.8024, 1e-3);
  assert.equal(ease(0), 0);
  assert.equal(ease(1), 1);
  assert.equal(ease(-1), 0);
  assert.equal(ease(2), 1);
});

test("the easing curve only ever moves forward", () => {
  let prev = 0;
  for (let i = 1; i <= 200; i++) {
    const v = ease(i / 200);
    assert.ok(v >= prev, `ease goes back at ${i / 200}`);
    prev = v;
  }
  assert.ok(ease(0.5) > 0.5, "an ease-out curve is past half way at half time");
});

test("lerp and clamp01", () => {
  assert.equal(lerp(10, 20, 0.5), 15);
  assert.equal(lerp(10, 20, -1), 10);
  assert.equal(lerp(10, 20, 9), 20);
  assert.equal(clamp01(NaN), 0);
});

test("hero marks start together and end at their own places", () => {
  const start = heroMarks(54.1, 38, 0);
  assert.equal(start.dot, start.ring);
  close(start.start, 46.05);
  const end = heroMarks(54.1, 38, 1);
  assert.equal(end.dot, 54.1);
  assert.equal(end.ring, 38);
  const mid = heroMarks(54.1, 38, 0.5);
  assert.ok(mid.dot > start.dot && mid.dot < 54.1);
  assert.ok(mid.ring < start.ring && mid.ring > 38);
  close(mid.dot - mid.start, mid.start - mid.ring); // they move apart at the same speed
});

test("funnel widths are fractions of the first step", () => {
  const flow = [{ n: 45762 }, { n: 27392 }, { n: 26897 }, { n: 16300 }];
  assert.deepEqual(funnelWidths(flow), [1, 0.5986, 0.5878, 0.3562]);
  assert.throws(() => funnelWidths([]), /No sample flow/);
  assert.throws(() => funnelWidths([{ n: 10 }, { n: 11 }]), /larger/);
  assert.throws(() => funnelWidths([{ n: 10 }, { n: 0 }]), /Bad count/);
  assert.throws(() => funnelWidths([{ n: 1.5 }]), /Bad count/);
});

test("counting lands exactly on the real figure", () => {
  assert.equal(countAt(0, 16300, 1), 16300);
  assert.equal(countAt(0, 16300, 5), 16300);
  assert.equal(countAt(0, 16300, 0), 0);
  assert.equal(countAt(45762, 16300, 1), 16300);
  const steps = countSteps(0, 45762, 30);
  assert.equal(steps.length, 31);
  assert.equal(steps[0], 0);
  assert.equal(steps.at(-1), 45762);
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i] >= steps[i - 1]);
  for (const s of steps) assert.ok(Number.isInteger(s));
  const down = countSteps(45762, 16300, 10);
  for (let i = 1; i < down.length; i++) assert.ok(down[i] <= down[i - 1]);
  assert.throws(() => countSteps(0, 1, 0));
});

test("stackSegments lays the verdict counts end to end on one scale", () => {
  const order = ["clear_majority", "clear_minority", "unclear"];
  const men = stackSegments({ clear_majority: 22, clear_minority: 1, unclear: 5 }, order, 32);
  assert.deepEqual(men.map((s) => s.n), [22, 1, 5]);
  assert.deepEqual(men.map((s) => s.start), [0, 0.6875, 0.7188]);
  assert.deepEqual(men.map((s) => s.width), [0.6875, 0.0313, 0.1563]);
  const women = stackSegments({ clear_majority: 6, clear_minority: 8, unclear: 16 }, order, 32);
  assert.deepEqual(women.map((s) => s.start), [0, 0.1875, 0.4375]);
  close(women.at(-1).start + women.at(-1).width, 30 / 32); // 2 groups left unfilled
  assert.deepEqual(stackSegments({ a: 0, b: 2 }, ["a", "b"], 2).map((s) => s.width), [0, 1]);
  assert.throws(() => stackSegments({ a: 3 }, ["a"], 2), /more than 2/);
  assert.throws(() => stackSegments({ a: -1 }, ["a"], 2), /Bad count/);
  assert.throws(() => stackSegments({}, ["a"], 2), /Bad count/);
  assert.throws(() => stackSegments({ a: 1 }, ["a"], 0), /total/);
});

test("the committed verdict counts fit the 32-country scale", () => {
  const data = JSON.parse(readFileSync(new URL("./data/say_do.json", import.meta.url), "utf8"));
  const order = ["clear_majority", "clear_minority", "unclear"];
  for (const sex of ["man", "woman"]) {
    const segs = stackSegments(data.counts[sex], order, data.countries.length);
    const filled = segs.reduce((t, s) => t + s.n, 0);
    assert.equal(filled + data.counts[sex].small_group, data.countries.length, sex);
  }
  assert.deepEqual(order.map((k) => data.counts.man[k]), [22, 1, 5]);
  assert.deepEqual(order.map((k) => data.counts.woman[k]), [6, 8, 16]);
});

test("formatCount uses thousands commas", () => {
  assert.equal(formatCount(45762), "45,762");
  assert.equal(formatCount(16300), "16,300");
  assert.equal(formatCount(900), "900");
});

test("stackRows keeps dots in a row at least minGap apart", () => {
  const places = [50, 51, 52, 60, 10, 50.5];
  const { rows, count } = stackRows(places, 5);
  assert.equal(rows.length, places.length);
  for (let r = 0; r < count; r++) {
    const xs = places.filter((_, i) => rows[i] === r).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= 5, `row ${r}: ${xs}`);
  }
  assert.equal(rows[4], 0); // 10 is placed first, in row 0
  assert.equal(count, 4); // 50, 50.5, 51, 52 are all within 5 of each other
  assert.deepEqual(stackRows([], 5), { rows: [], count: 0 });
  assert.deepEqual(stackRows([1, 50, 99], 5), { rows: [0, 0, 0], count: 1 });
});

test("driftFrom is small, deterministic and alternates sides", () => {
  assert.deepEqual(driftFrom(3), driftFrom(3));
  assert.ok(driftFrom(0).dx < 0 && driftFrom(1).dx > 0);
  for (let i = 0; i < 32; i++) {
    const { dx, dy } = driftFrom(i);
    assert.ok(Math.abs(dx) <= 8 && dy > 0 && dy <= 24);
  }
});
