import { test } from "node:test";
import assert from "node:assert/strict";
import { NAV_LINKS, ROUTE_PATHS, clearsSession, navVisible, routeOf } from "./routes.js";

test("known hashes map to their page", () => {
  assert.equal(routeOf("#/"), "/");
  assert.equal(routeOf("#/countries"), "/countries");
  assert.equal(routeOf("#/methods"), "/methods");
});

test("empty, unknown and malformed hashes fall back to the landing page", () => {
  for (const hash of ["", "#", undefined, "#/nope", "#countries", "#/countries/", "#/__proto__", "#/constructor"]) {
    assert.equal(routeOf(hash), "/", `hash ${hash}`);
  }
});

test("the bar links every page once, household tool first", () => {
  assert.deepEqual(NAV_LINKS.map(([route]) => route), ROUTE_PATHS);
  assert.deepEqual(NAV_LINKS.map(([, label]) => label), ["Household tool", "Country view", "Methods"]);
});

test("the bar is hidden during setup, questions and hand-over only", () => {
  for (const screen of ["intro", "answer-A", "pass", "answer-B"]) {
    assert.equal(navVisible("/", screen), false, screen);
  }
  for (const screen of ["landing", "reveal", "planner"]) {
    assert.equal(navVisible("/", screen), true, screen);
  }
  // The analysis pages always show it, whatever the household screen was.
  for (const route of ["/countries", "/methods"]) {
    for (const screen of ["landing", "intro", "answer-B", "reveal"]) {
      assert.equal(navVisible(route, screen), true, `${route} ${screen}`);
    }
  }
});

test("leaving the household tool ends the session; other moves keep it", () => {
  assert.equal(clearsSession("/", "/countries"), true);
  assert.equal(clearsSession("/", "/methods"), true);
  assert.equal(clearsSession("/countries", "/"), false);
  assert.equal(clearsSession("/countries", "/methods"), false);
  assert.equal(clearsSession("/", "/"), false);
});
