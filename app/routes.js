// Hash routes for the site. Kept free of DOM code so it can be tested in Node.
// Only the page name goes in the URL; answers and names never do.

// "/" is the landing story; the household tool has its own page, "/tool".
export const ROUTE_PATHS = ["/", "/tool", "/countries", "/methods"];

// "#/countries" -> "/countries". Empty, unknown or malformed hashes -> "/".
export function routeOf(hash) {
  const path = String(hash || "").replace(/^#/, "") || "/";
  return ROUTE_PATHS.includes(path) ? path : "/";
}

// The top bar's links, in order: [route, label]. The landing ("/") is
// reached from the site name at the left of the bar.
export const NAV_LINKS = [
  ["/tool", "Household tool"],
  ["/countries", "Country view"],
  ["/methods", "Methods"],
];

// Household screens where the bar is hidden, so no one leaves mid-answer:
// both partners' questions and the hand-over. The setup screen ("intro") is
// the tool's first page, reached from the bar, so the bar stays there.
export const MID_SESSION = ["answer-A", "pass", "answer-B"];

/** Is the top bar shown? Hidden only on the household tool's mid-session screens. */
export function navVisible(route, screen) {
  return !(route === "/tool" && MID_SESSION.includes(screen));
}

/**
 * Does moving from one route to another end the household session? Leaving
 * the household tool for another page clears every name and answer, so
 * coming back starts at setup and never shows anyone's answers again.
 */
export function clearsSession(from, to) {
  return from === "/tool" && to !== "/tool";
}
