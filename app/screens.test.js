// Renders the real household tool (main.js) in Node, on a small fake DOM, and
// walks every screen: setup, all 10 questions for both partners, the hand-over,
// the reveal (with its "Things to talk about" section) and the planner. It fails
// if a stray value ("null", "undefined", "false", "NaN", "[object Object]")
// shows up as text. The fake DOM (fake-dom.js) turns a null child into the
// text "null", exactly as a browser does.

import { test } from "node:test";
import assert from "node:assert/strict";
import { Text_, installDom } from "./fake-dom.js";

const STRAY = /\b(null|undefined|false|NaN)\b|\[object Object\]/;

// --- The walk ------------------------------------------------------------------
const tick = () => new Promise((r) => setTimeout(r, 0));

async function walkTool() {
  installDom();
  await import("./main.js");
  for (let i = 0; i < 20 && !document.getElementById("app")?.childNodes.length; i++) await tick();
  const app = document.getElementById("app");
  const screens = [];
  const look = (label) => {
    const h1 = app.querySelector("h1");
    const nodes = [...app.descendants()].filter((n) => n instanceof Text_).map((n) => n.data);
    screens.push({ label, heading: h1 ? h1.textContent : "", text: app.textContent, nodes });
  };
  const submit = () => app.querySelector("form").dispatch("submit");
  const click = (sel) => app.querySelector(sel).dispatch("click");

  look("setup");
  app.querySelector("#name-A").value = "Ana";
  app.querySelector("#name-B").value = "Ben";
  submit();
  for (const who of ["A", "B"]) {
    for (let q = 1; q <= 10; q++) {
      look(`partner ${who}, question ${q}`);
      const slider = app.querySelector("#pos");
      slider.value = String(q % 5); // spread the answers across the scale
      slider.dispatch("input");
      submit();
    }
    if (who === "A") { look("hand-over"); click("button.primary"); }
  }
  look("reveal (with things to talk about)");
  click("button.pill");
  look("planner");
  return screens;
}

const screens = await walkTool();

test("the walk reaches every screen of the tool", () => {
  assert.equal(screens.length, 24); // setup + 10 + hand-over + 10 + reveal + planner
  assert.match(screens[1].heading, /Question 1 of 10/);
  assert.match(screens[10].heading, /Question 10 of 10/);
  assert.equal(screens[11].label, "hand-over");
  assert.match(screens[21].heading, /Question 10 of 10/);
  assert.match(screens[22].text, /Things to talk about/);
  assert.equal(screens[23].label, "planner");
});

for (const s of screens) {
  test(`no stray value is rendered as text: ${s.label}`, () => {
    // One text node at a time: textContent runs neighbours together
    // ("appointmentsnull"), which would hide a stray "null" from .
    const bad = s.nodes.filter((t) => STRAY.test(t));
    assert.deepEqual(bad, [], `rendered on ${s.label}: ${JSON.stringify(bad)}`);
  });
}
