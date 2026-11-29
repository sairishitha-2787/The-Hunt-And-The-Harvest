// Hash routes for the site. Kept free of DOM code so it can be tested in Node.
// Only the page name goes in the URL; answers and names never do.

export const ROUTE_PATHS = ["/", "/countries", "/methods"];

// "#/countries" -> "/countries". Empty, unknown or malformed hashes -> "/".
export function routeOf(hash) {
  const path = String(hash || "").replace(/^#/, "") || "/";
  return ROUTE_PATHS.includes(path) ? path : "/";
}
