import { test } from "node:test";
import assert from "node:assert/strict";
import { NAV_LINKS, ROUTE_PATHS, clearsSession, navVisible, routeOf } from "./routes.js";

test("known hashes map to their page", () => {
  assert.equal(routeOf("#/"), "/");
  assert.equal(routeOf("#/tool"), "/tool");
  assert.equal(routeOf("#/countries"), "/countries");
  assert.equal(routeOf("#/methods"), "/methods");
});

test("empty, unknown and malformed hashes fall back to the landing page", () => {
  for (const hash of ["", "#", undefined, "#/nope", "#countries", "#/countries/", "#/tool/", "#tool",
    "#/__proto__", "#/constructor"]) {
    assert.equal(routeOf(hash), "/", `hash ${hash}`);
  }
});

test("the bar links every page but the landing once, household tool first", () => {
  // The landing is linked from the site name, not from the list.
  assert.deepEqual(NAV_LINKS.map(([route]) => route), ROUTE_PATHS.filter((r) => r !== "/"));
  assert.deepEqual(NAV_LINKS.map(([, label]) => label), ["Household tool", "Country view", "Methods"]);
});

test("the bar is hidden during the questions and hand-over only", () => {
  for (const screen of ["answer-A", "pass", "answer-B"]) {
    assert.equal(navVisible("/tool", screen), false, screen);
  }
  for (const screen of ["intro", "reveal", "planner"]) {
    assert.equal(navVisible("/tool", screen), true, screen);
  }
  // The landing and the analysis pages always show it, whatever the household
  // screen was.
  for (const route of ["/", "/countries", "/methods"]) {
    for (const screen of ["intro", "answer-A", "pass", "answer-B", "reveal"]) {
      assert.equal(navVisible(route, screen), true, `${route} ${screen}`);
    }
  }
});

test("leaving the household tool ends the session; other moves keep it", () => {
  assert.equal(clearsSession("/tool", "/"), true);
  assert.equal(clearsSession("/tool", "/countries"), true);
  assert.equal(clearsSession("/tool", "/methods"), true);
  assert.equal(clearsSession("/", "/tool"), false);
  assert.equal(clearsSession("/countries", "/tool"), false);
  assert.equal(clearsSession("/countries", "/methods"), false);
  assert.equal(clearsSession("/tool", "/tool"), false);
});
