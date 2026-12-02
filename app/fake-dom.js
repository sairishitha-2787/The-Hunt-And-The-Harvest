// A small fake DOM for rendering main.js in Node (screens.test.js,
// landing.test.js). It follows the spec where it matters to those tests:
// append() and replaceChildren() turn anything that is not a node into text,
// exactly as a browser does, so a null child renders as "null".
// Not a test file itself (no .test.js), and nothing in the app imports it.

import { readFileSync } from "node:fs";

export class Node_ {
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
  remove() { const p = this.parentNode; if (p) { p.childNodes.splice(p.childNodes.indexOf(this), 1); this.parentNode = null; } }
  replaceWith(n) { const p = this.parentNode; p.childNodes[p.childNodes.indexOf(this)] = n; n.parentNode = p; }
  before(n) { const p = this.parentNode; p.childNodes.splice(p.childNodes.indexOf(this), 0, n); n.parentNode = p; }
  *descendants() { for (const c of this.childNodes) { yield c; if (c.childNodes) yield* c.descendants(); } }
}
export class Text_ extends Node_ { constructor(data) { super(); this.data = data; } get textContent() { return this.data; } }

export class Element_ extends Node_ {
  constructor(tag) {
    super();
    this.tagName = tag.toUpperCase();
    this.attrs = new Map();
    this.listeners = {};
    const props = new Map();
    this.style = { setProperty: (k, v) => props.set(k, String(v)), getPropertyValue: (k) => props.get(k) ?? "" };
    this.checked = false; this.disabled = false; this.hidden = false; this.tabIndex = -1;
    this.offsetHeight = 48;
  }
  get children() { return this.childNodes.filter((n) => n instanceof Element_); }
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

// The data files come from app/data by default; pass `fetch` to delay or
// fail them, and `hash` to open another page.
export function installDom({ hash = "#/tool", fetch } = {}) {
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
    location: { hash },
    ResizeObserver: noopObserver,
    IntersectionObserver: noopObserver,
    matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
    scrollTo() {},
    scrollY: 0,
    addEventListener() {},
    removeEventListener() {},
    fetch: fetch || (async (path) => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL(`./${path}`, import.meta.url), "utf8")) })),
  });
  globalThis.window = globalThis;
}
