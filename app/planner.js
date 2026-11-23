// Pure functions for the planner: no DOM, no state. Tested in planner.test.js.
//
// An assignment says who does a task in the plan:
//   "A", "B"     one partner does all of it
//   "shared"     both together; hours split 50/50
//   "alternate"  taking turns; hours split 50/50 over time
//   "third"      someone outside the couple; counts for neither partner
// Hours are the weekly hours the whole task takes. A task with no hours
// entered counts as 0.

const SPLIT = {
  A: [1, 0],
  B: [0, 1],
  shared: [0.5, 0.5],
  alternate: [0.5, 0.5],
  third: [0, 0],
};

export const ASSIGNMENTS = Object.keys(SPLIT);

// Suggestions only ever move a task to one partner or to "shared".
// "shared" comes first so that, on a tie, the gentler change wins.
const TARGETS = ["shared", "A", "B"];

const EPS = 1e-9;
const MAX_HOURS = 168; // hours in a week

/**
 * Parse a typed hours value. Empty -> null (not entered). A number from 0 to
 * 168 -> that number ("2,5" is read as 2.5). Anything else -> NaN (invalid).
 */
export function parseHours(text) {
  if (text === null || text === undefined) return null;
  const s = String(text).trim().replace(",", ".");
  if (s === "") return null;
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(s)) return NaN;
  const n = Number(s);
  return n <= MAX_HOURS ? n : NaN;
}

function checkHours(value, what) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`${what} must be a number >= 0, got ${value}`);
  }
}

/**
 * Weekly household hours for each partner: { A, B }.
 * tasks: task ids; assignment: id -> one of ASSIGNMENTS; hours: id -> number,
 * or null/undefined when not entered (counts 0).
 */
export function load(tasks, assignment, hours) {
  let A = 0;
  let B = 0;
  for (const task of tasks) {
    const who = assignment[task];
    if (!Object.hasOwn(SPLIT, who)) throw new Error(`Unknown assignment for ${task}: ${who}`);
    const h = hours[task];
    if (h === null || h === undefined) continue;
    checkHours(h, `Hours for ${task}`);
    A += h * SPLIT[who][0];
    B += h * SPLIT[who][1];
  }
  return { A, B };
}

/**
 * Compare the two partners' hours.
 * mode "household": household hours only.
 * mode "total": paid + household hours. Needs paid hours for both partners;
 * if either is missing (null/undefined) the result is
 * { available: false }, never a comparison that treats missing as 0.
 *
 * Returns { available: true, mode, hoursA, hoursB, diff, shareA, shareB }:
 * diff = hoursA - hoursB (positive: A does more); shares are fractions of the
 * couple's total, or null when the total is 0.
 */
export function gap(loadA, loadB, paidA, paidB, mode) {
  checkHours(loadA, "loadA");
  checkHours(loadB, "loadB");
  let hoursA;
  let hoursB;
  if (mode === "household") {
    hoursA = loadA;
    hoursB = loadB;
  } else if (mode === "total") {
    if (paidA === null || paidA === undefined || paidB === null || paidB === undefined) {
      return { available: false, mode, reason: "paid hours missing" };
    }
    checkHours(paidA, "paidA");
    checkHours(paidB, "paidB");
    hoursA = loadA + paidA;
    hoursB = loadB + paidB;
  } else {
    throw new Error(`mode must be "household" or "total", got ${mode}`);
  }
  const total = hoursA + hoursB;
  return {
    available: true,
    mode,
    hoursA,
    hoursB,
    diff: hoursA - hoursB,
    shareA: total > 0 ? hoursA / total : null,
    shareB: total > 0 ? hoursB / total : null,
  };
}

/**
 * Single-task reassignments (to "A", "B" or "shared") that make |gap|
 * smaller. At most one per task (its best move), sorted by improvement,
 * largest first; ties keep task order. At most `max` (default 3).
 * Tasks with no hours, or done by a third person, are never suggested.
 * Each: { task, from, to, diffBefore, diffAfter, improvement }.
 * Returns [] when the gap can't be computed (e.g. "total" without paid hours).
 */
export function suggestions(tasks, assignment, hours, paidA, paidB, mode, max = 3) {
  const gapWith = (asg) => {
    const l = load(tasks, asg, hours);
    return gap(l.A, l.B, paidA, paidB, mode);
  };
  const now = gapWith(assignment);
  if (!now.available) return [];

  const found = [];
  for (const task of tasks) {
    const from = assignment[task];
    if (from === "third" || !(hours[task] > 0)) continue;
    let best = null;
    for (const to of TARGETS) {
      if (to === from) continue;
      if (to === "shared" && from === "alternate") continue; // same split, no change
      const after = gapWith({ ...assignment, [task]: to });
      const improvement = Math.abs(now.diff) - Math.abs(after.diff);
      if (improvement > EPS && (!best || improvement > best.improvement + EPS)) {
        best = { task, from, to, diffBefore: now.diff, diffAfter: after.diff, improvement };
      }
    }
    if (best) found.push(best);
  }
  // Array.prototype.sort is stable, so equal improvements keep task order.
  found.sort((x, y) => {
    if (y.improvement - x.improvement > EPS) return 1;
    if (x.improvement - y.improvement > EPS) return -1;
    return 0;
  });
  return found.slice(0, max);
}

/**
 * Starting assignment for a task from the two answers (positions on the
 * shared 0-4 scale from logic.js, null = third person). Only where both
 * partners gave the same position; everything else starts as "shared".
 */
export function agreedAssignment(posA, posB) {
  if (posA !== posB) return "shared";
  if (posA === null) return "third";
  if (posA <= 1) return "A";
  if (posA >= 3) return "B";
  return "shared";
}
