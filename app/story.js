// Pure helpers for the landing story (#/). No DOM code, so it can be tested in
// Node. The page's motion uses one easing curve (EASE, the same numbers as
// --ease in style.css; story.test.js checks they match) and the helpers below
// work out where things are at a given progress p, from 0 (start) to 1 (end).

// --ease in style.css: cubic-bezier(.22, .61, .36, 1).
export const EASE = [0.22, 0.61, 0.36, 1];

/** CSS cubic-bezier(x1, y1, x2, y2) as a function of time 0..1 -> progress. */
export function cubicBezier(x1, y1, x2, y2) {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  const slope = (a, b, t) => 3 * a * (1 - t) ** 2 + 6 * (b - a) * t * (1 - t) + 3 * (1 - b) * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    // Solve at(x1, x2, t) = x for t: Newton steps, then bisection if needed.
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = at(x1, x2, t) - x;
      if (Math.abs(err) < 1e-7) return at(y1, y2, t);
      const d = slope(x1, x2, t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 40; i++) {
      if (at(x1, x2, t) < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return at(y1, y2, t);
  };
}

export const ease = cubicBezier(...EASE);

export const clamp01 = (p) => Math.min(1, Math.max(0, Number.isFinite(p) ? p : 0));

/** Straight-line interpolation from a to b at progress p (clamped to 0..1). */
export function lerp(a, b, p) {
  return a + (b - a) * clamp01(p);
}

/**
 * Hero track: the dot and the ring start together, half way between their
 * final places, and move apart to them. Returns each mark's place (percent)
 * at progress p, plus the start point, already eased.
 */
export function heroMarks(dot, ring, p) {
  const start = (dot + ring) / 2;
  const e = ease(clamp01(p));
  return { start, dot: lerp(start, dot, e), ring: lerp(start, ring, e) };
}

/**
 * Sample flow -> bar widths as fractions of the first step (0..1, 4 places).
 * Throws if the flow is empty, has a bad count, or ever grows: each step is a
 * subset of the one before.
 */
export function funnelWidths(steps) {
  if (!Array.isArray(steps) || steps.length === 0) throw new Error("No sample flow");
  const first = steps[0].n;
  return steps.map((s, i) => {
    if (!Number.isInteger(s.n) || s.n <= 0) throw new Error(`Bad count at step ${i}`);
    if (i > 0 && s.n > steps[i - 1].n) throw new Error(`Step ${i} is larger than step ${i - 1}`);
    return Math.round((s.n / first) * 1e4) / 1e4;
  });
}

/**
 * Stacked bar: counts -> segments in `order`, each with its start and width
 * as fractions of `total` (0..1, 4 places). Starts are sums of the widths
 * before, so segments meet exactly; zero counts give zero-width segments.
 * Throws if a count is missing or negative, or the counts exceed `total`.
 */
export function stackSegments(counts, order, total) {
  if (!Number.isInteger(total) || total <= 0) throw new Error("total must be a positive integer");
  let used = 0;
  const round = (x) => Math.round(x * 1e4) / 1e4;
  return order.map((key) => {
    const n = counts[key];
    if (!Number.isInteger(n) || n < 0) throw new Error(`Bad count for ${key}`);
    const start = used;
    used += n;
    if (used > total) throw new Error(`Counts add up to more than ${total}`);
    return { key, n, start: round(start / total), width: round(n / total) };
  });
}

/** The number shown while counting from `from` to `to`, at progress p (eased). */
export function countAt(from, to, p) {
  if (clamp01(p) === 1) return to; // always lands exactly on the real figure
  return Math.round(lerp(from, to, ease(p)));
}

/** `frames` + 1 evenly timed values from `from` to `to`; the last is `to`. */
export function countSteps(from, to, frames) {
  if (!Number.isInteger(frames) || frames < 1) throw new Error("frames must be a positive integer");
  return Array.from({ length: frames + 1 }, (_, i) => countAt(from, to, i / frames));
}

/** 45762 -> "45,762" */
export function formatCount(n) {
  return n.toLocaleString("en-GB");
}

/**
 * Country dots: places on a 0-100 scale -> a row for each dot, so dots in the
 * same row are at least `minGap` apart. Greedy, lowest place first: each dot
 * takes the first row whose last dot is far enough away. Returns rows in the
 * input order and the number of rows used.
 */
export function stackRows(places, minGap) {
  const order = places.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const lastInRow = [];
  const rows = new Array(places.length);
  for (const [x, i] of order) {
    let r = lastInRow.findIndex((last) => x - last >= minGap);
    if (r === -1) r = lastInRow.length;
    lastInRow[r] = x;
    rows[i] = r;
  }
  return { rows, count: lastInRow.length };
}

/**
 * Where a country dot drifts in from, as offsets from its place: a few points
 * sideways (alternating) and a little down, the same every time for the same
 * index (no randomness, so the page looks the same on every load).
 */
export function driftFrom(index) {
  const side = index % 2 === 0 ? -1 : 1;
  return { dx: side * (4 + (index % 3) * 2), dy: 12 + (index % 4) * 4 };
}
