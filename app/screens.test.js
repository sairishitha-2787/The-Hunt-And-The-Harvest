// Renders the real household tool (main.js) in Node, on a small fake DOM, and
// walks every screen: setup, all 10 questions for both partners, the hand-over,
// the reveal (with its "Things to talk about" section) and the planner. It fails
// if a stray value ("null", "undefined", "false", "NaN", "[object Object]")
// shows up as text. The fake DOM follows the spec where it matters here:
// append() and replaceChildren() turn anything that is not a node into text,
// exactly as a browser does, so a null child renders as "null".

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const STRAY = /\b(null|undefined|false|NaN)\b|\[object Object\]/;

// --- Fake DOM ------------------------------------------------------------------
class Node_ {
  constructor() { this.childNodes = []; this.parentNode = null; }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(""); }
  set textContent(v) { this.replaceChildren(String(v)); }
  #adopt(items) {
    return items.map((c) => {
      const n = c instanceof Node_ ? c : new Text_(String(c)); // spec: non-nodes become text
      if (n.parentNode) n.parentNode.childNodes.splice(n.parentNode.childNodes.indexOf(n), 1);
      n.parentNode = this;
      return n;
    });
  }
  append(...items) { this.childNodes.push(...this.#adopt(items)); }
  replaceChildren(...items) {
    for (const c of this.childNodes) c.parentNode = null;
    this.childNodes = this.#adopt(items);
  }
  replaceWith(n) { const p = this.parentNode; p.childNodes[p.childNodes.indexOf(this)] = n; n.parentNode = p; }
  before(n) { const p = this.parentNode; p.childNodes.splice(p.childNodes.indexOf(this), 0, n); n.parentNode = p; }
  *descendants() { for (const c of this.childNodes) { yield c; if (c.childNodes) yield* c.descendants(); } }
}
class Text_ extends Node_ { constructor(data) { super(); this.data = data; } get textContent() { return this.data; } }

class Element_ extends Node_ {
  constructor(tag) {
    super();
    this.tagName = tag.toUpperCase();
    this.attrs = new Map();
    this.listeners = {};
    this.style = { setProperty() {} };
    this.checked = false; this.disabled = false; this.hidden = false; this.tabIndex = -1;
    this.offsetHeight = 48;
  }
  get id() { return this.getAttribute("id") || ""; }
  set id(v) { this.setAttribute("id", v); }
  get className() { return this.getAttribute("class") || ""; }
  set className(v) { this.setAttribute("class", v); }
  get classList() {
    const set = (list) => this.setAttribute("class", [...new Set(list)].join(" "));
    const list = () => this.className.split(/\s+/).filter(Boolean);
    return {
      contains: (c) => list().includes(c),
      add: (...c) => set([...list(), ...c]),
      remove: (...c) => set(list().filter((x) => !c.includes(x))),
      toggle: (c, force = !list().includes(c)) => { force ? set([...list(), c]) : set(list().filter((x) => x !== c)); return force; },
    };
  }
  get value() { return this._value ?? this.getAttribute("value") ?? ""; }
  set value(v) { this._value = String(v); }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  removeAttribute(k) { this.attrs.delete(k); }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener() {}
  dispatch(type, extra = {}) {
    const e = { type, target: this, key: extra.key, preventDefault() {}, ...extra };
    for (const fn of this.listeners[type] || []) fn(e);
  }
  focus() { document.activeElement = this; }
  matches(sel) {
    const m = sel.match(/^([a-z0-9]*)((?:[#.][\w-]+)*)$/i);
    if (!m) throw new Error(`fake DOM: unsupported selector ${sel}`);
    if (m[1] && this.tagName !== m[1].toUpperCase()) return false;
    for (const [, kind, name] of m[2].matchAll(/([#.])([\w-]+)/g)) {
      if (kind === "#" ? this.id !== name : !this.classList.contains(name)) return false;
    }
    return true;
  }
  querySelectorAll(sel) { return [...this.descendants()].filter((n) => n instanceof Element_ && n.matches(sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  get elements() {
    const out = {};
    for (const n of this.querySelectorAll("input")) {
      const name = n.getAttribute("name");
      if (!name) continue;
      if (n.getAttribute("type") === "radio") {
        out[name] ||= { get value() { return this.list.find((r) => r.checked)?.value ?? ""; }, list: [] };
        out[name].list.push(n);
      } else out[name] = n;
    }
    for (const n of this.querySelectorAll("select")) out[n.getAttribute("name")] = n;
    return out;
  }
}

function installDom() {
  const body = new Element_("body");
  const placeholder = new Element_("main");
  placeholder.id = "app";
  body.append(placeholder);
  const html = new Element_("html");
  html.append(body);
  globalThis.document = {
    body, documentElement: html, activeElement: null,
    createElement: (t) => new Element_(t),
    createElementNS: (_ns, t) => new Element_(t),
    createTextNode: (d) => new Text_(d),
    getElementById: (id) => body.querySelector(`#${id}`),
  };
  const noopObserver = class { observe() {} disconnect() {} unobserve() {} };
  Object.assign(globalThis, {
    Node: Node_, Element: Element_, HTMLElement: Element_, SVGElement: class {},
    location: { hash: "#/tool" },
    ResizeObserver: noopObserver,
    IntersectionObserver: noopObserver,
    matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
    scrollTo() {},
    scrollY: 0,
    addEventListener() {},
    removeEventListener() {},
    fetch: async (path) => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL(`./${path}`, import.meta.url), "utf8")) }),
  });
  globalThis.window = globalThis;
}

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
