import { test } from "node:test";
import assert from "node:assert/strict";

import { agreedAssignment, gap, load, parseHours, suggestions } from "./planner.js";

const TASKS = ["laundry", "meals", "cleaning"];

// --- load ------------------------------------------------------------------

test("load: each assignment type", () => {
  const asg = { laundry: "A", meals: "B", cleaning: "shared" };
  const hrs = { laundry: 3, meals: 5, cleaning: 4 };
  assert.deepEqual(load(TASKS, asg, hrs), { A: 5, B: 7 });
});

test("load: alternate splits 50/50 like shared", () => {
  const hrs = { laundry: 3, meals: 0, cleaning: 0 };
  const base = { meals: "A", cleaning: "A" };
  assert.deepEqual(
    load(TASKS, { ...base, laundry: "alternate" }, hrs),
    load(TASKS, { ...base, laundry: "shared" }, hrs),
  );
  assert.deepEqual(load(TASKS, { ...base, laundry: "alternate" }, hrs), { A: 1.5, B: 1.5 });
});

test("load: third person counts for neither", () => {
  const asg = { laundry: "third", meals: "A", cleaning: "B" };
  assert.deepEqual(load(TASKS, asg, { laundry: 10, meals: 1, cleaning: 2 }), { A: 1, B: 2 });
});

test("load: tasks with no hours count 0", () => {
  const asg = { laundry: "A", meals: "B", cleaning: "shared" };
  assert.deepEqual(load(TASKS, asg, {}), { A: 0, B: 0 });
  assert.deepEqual(load(TASKS, asg, { laundry: null, meals: undefined, cleaning: 2 }), { A: 1, B: 1 });
});

test("load: all zero hours", () => {
  const asg = { laundry: "A", meals: "B", cleaning: "shared" };
  assert.deepEqual(load(TASKS, asg, { laundry: 0, meals: 0, cleaning: 0 }), { A: 0, B: 0 });
});

test("load: rejects unknown assignments and bad hours", () => {
  assert.throws(() => load(["laundry"], { laundry: "C" }, {}));
  assert.throws(() => load(["laundry"], {}, {}));
  assert.throws(() => load(["laundry"], { laundry: "A" }, { laundry: -1 }));
  assert.throws(() => load(["laundry"], { laundry: "A" }, { laundry: NaN }));
  assert.throws(() => load(["laundry"], { laundry: "A" }, { laundry: "3" }));
});

// --- gap -------------------------------------------------------------------

test("gap: household mode ignores paid hours", () => {
  const g = gap(12, 8, 40, 0, "household");
  assert.equal(g.available, true);
  assert.equal(g.diff, 4);
  assert.equal(g.shareA, 0.6);
  assert.equal(g.shareB, 0.4);
});

test("gap: total mode adds paid hours", () => {
  const g = gap(12, 8, 30, 40, "total");
  assert.equal(g.hoursA, 42);
  assert.equal(g.hoursB, 48);
  assert.equal(g.diff, -6); // negative: B does more
  assert.ok(Math.abs(g.shareA + g.shareB - 1) < 1e-12);
});

test("gap: total mode is unavailable when paid hours are missing, not zero", () => {
  for (const [pa, pb] of [[null, 40], [40, null], [undefined, undefined], [null, null]]) {
    const g = gap(12, 8, pa, pb, "total");
    assert.equal(g.available, false);
    assert.equal(g.diff, undefined);
  }
  // Household mode still works without paid hours.
  assert.equal(gap(12, 8, null, null, "household").available, true);
});

test("gap: paid hours of 0 are a real answer", () => {
  const g = gap(10, 10, 0, 0, "total");
  assert.equal(g.available, true);
  assert.equal(g.diff, 0);
});

test("gap: all zero hours -> no difference, shares undefined", () => {
  const g = gap(0, 0, null, null, "household");
  assert.equal(g.diff, 0);
  assert.equal(g.shareA, null);
  assert.equal(g.shareB, null);
  assert.equal(gap(0, 0, 0, 0, "total").shareA, null);
});

test("gap: one partner has everything", () => {
  const g = gap(15, 0, null, null, "household");
  assert.equal(g.diff, 15);
  assert.equal(g.shareA, 1);
  assert.equal(g.shareB, 0);
});

test("gap: rejects unknown mode and bad values", () => {
  assert.throws(() => gap(1, 1, 0, 0, "paid"));
  assert.throws(() => gap(-1, 1, 0, 0, "household"));
  assert.throws(() => gap(1, 1, NaN, 0, "total"));
});

// --- suggestions -----------------------------------------------------------

test("suggestions: one partner has everything", () => {
  const asg = { laundry: "A", meals: "A", cleaning: "A" };
  const hrs = { laundry: 4, meals: 6, cleaning: 0 };
  const s = suggestions(TASKS, asg, hrs, null, null, "household");
  // gap 10. laundry -> B: 2; meals -> B: -2. Both improve by 8; task order kept.
  assert.deepEqual(s.map((x) => [x.task, x.to, x.diffAfter]), [
    ["laundry", "B", 2],
    ["meals", "B", -2],
  ]);
  assert.ok(s.every((x) => x.improvement === 8 && x.diffBefore === 10));
  // cleaning has 0 hours, so moving it can't help and isn't suggested.
  assert.ok(!s.some((x) => x.task === "cleaning"));
});

test("suggestions: sorted by improvement, at most 3, one per task", () => {
  const tasks = ["t1", "t2", "t3", "t4", "t5"];
  const asg = Object.fromEntries(tasks.map((t) => [t, "A"]));
  const hrs = { t1: 1, t2: 2, t3: 3, t4: 4, t5: 5 }; // gap 15
  const s = suggestions(tasks, asg, hrs, null, null, "household");
  assert.equal(s.length, 3);
  assert.deepEqual(s.map((x) => x.task), ["t5", "t4", "t3"]);
  assert.equal(new Set(s.map((x) => x.task)).size, s.length);
  for (let i = 1; i < s.length; i++) assert.ok(s[i - 1].improvement >= s[i].improvement);
});

test("suggestions: prefers shared on a tie", () => {
  // gap 4 (A: 4 from laundry). laundry -> shared: 0; -> B: -4. Shared wins.
  const s = suggestions(["laundry"], { laundry: "A" }, { laundry: 4 }, null, null, "household");
  assert.deepEqual(s.map((x) => [x.to, x.diffAfter]), [["shared", 0]]);
});

test("suggestions: none when already even", () => {
  const asg = { laundry: "A", meals: "B", cleaning: "shared" };
  assert.deepEqual(suggestions(TASKS, asg, { laundry: 3, meals: 3, cleaning: 2 }, null, null, "household"), []);
});

test("suggestions: none when all hours are zero or missing", () => {
  const asg = { laundry: "A", meals: "A", cleaning: "A" };
  assert.deepEqual(suggestions(TASKS, asg, {}, null, null, "household"), []);
  assert.deepEqual(suggestions(TASKS, asg, { laundry: 0, meals: 0, cleaning: 0 }, 0, 0, "total"), []);
});

test("suggestions: total mode without paid hours gives none", () => {
  const asg = { laundry: "A", meals: "A", cleaning: "A" };
  assert.deepEqual(suggestions(TASKS, asg, { laundry: 4 }, null, 40, "total"), []);
});

test("suggestions: total mode accounts for paid hours", () => {
  // Household: A 6, B 0. Paid: A 0, B 40 -> total A 6, B 40, diff -34.
  // Moving work to B would widen the gap; nothing to suggest.
  const asg = { laundry: "A", meals: "A", cleaning: "A" };
  const hrs = { laundry: 2, meals: 4 };
  assert.deepEqual(suggestions(TASKS, asg, hrs, 0, 40, "total"), []);
  // In household mode the same plan does get suggestions.
  assert.ok(suggestions(TASKS, asg, hrs, 0, 40, "household").length > 0);
});

test("suggestions: skips third-person tasks; alternate -> shared is not a change", () => {
  const asg = { laundry: "third", meals: "alternate", cleaning: "B" };
  const hrs = { laundry: 10, meals: 4, cleaning: 6 }; // A 2, B 8, diff -6
  const s = suggestions(TASKS, asg, hrs, null, null, "household");
  assert.ok(!s.some((x) => x.task === "laundry"));
  assert.ok(!s.some((x) => x.task === "meals" && x.to === "shared"));
  assert.deepEqual(s.map((x) => [x.task, x.to]), [["cleaning", "shared"], ["meals", "A"]]);
});

// --- parseHours, agreedAssignment ------------------------------------------

test("parseHours", () => {
  assert.equal(parseHours(""), null);
  assert.equal(parseHours("  "), null);
  assert.equal(parseHours(undefined), null);
  assert.equal(parseHours("0"), 0);
  assert.equal(parseHours("2.5"), 2.5);
  assert.equal(parseHours("2,5"), 2.5);
  assert.equal(parseHours(".5"), 0.5);
  assert.equal(parseHours("168"), 168);
  for (const bad of ["-1", "abc", "1e3", "169", "2h", "1.2.3"]) {
    assert.ok(Number.isNaN(parseHours(bad)), bad);
  }
});

test("agreedAssignment: prefill only where both answers match", () => {
  assert.equal(agreedAssignment(0, 0), "A");
  assert.equal(agreedAssignment(1, 1), "A");
  assert.equal(agreedAssignment(2, 2), "shared");
  assert.equal(agreedAssignment(3, 3), "B");
  assert.equal(agreedAssignment(4, 4), "B");
  assert.equal(agreedAssignment(null, null), "third");
  assert.equal(agreedAssignment(0, 1), "shared"); // slightly different
  assert.equal(agreedAssignment(0, 4), "shared");
  assert.equal(agreedAssignment(null, 2), "shared");
});
