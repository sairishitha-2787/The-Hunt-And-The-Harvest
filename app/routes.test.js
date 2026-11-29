import { test } from "node:test";
import assert from "node:assert/strict";
import { routeOf } from "./routes.js";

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
