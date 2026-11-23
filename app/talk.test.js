import { test } from "node:test";
import assert from "node:assert/strict";

import { CLOSING, INTRO, PROMPTS, starters } from "./talk.js";
import { QUESTIONS } from "./questions.js";

test("every question has exactly one prompt", () => {
  assert.deepEqual(Object.keys(PROMPTS).sort(), QUESTIONS.map((q) => q.id).sort());
});

test("prompts never ask who is right", () => {
  for (const text of [INTRO, CLOSING, ...Object.values(PROMPTS)]) {
    assert.doesNotMatch(text, /\b(right|wrong|fault|blame|fair)\b/i, text);
  }
});

test("each task prompt is about a normal or recent week", () => {
  for (const [id, text] of Object.entries(PROMPTS)) {
    assert.match(text, /normal|last|week/i, id);
    assert.match(text, /\?$/, id); // a single question
  }
});

test("starters: only 'disagree' tasks, in order", () => {
  const rows = [
    { id: "laundry", verdict: "agree" },
    { id: "meals", verdict: "disagree" },
    { id: "cleaning", verdict: "slightly different" },
    { id: "groceries", verdict: "disagree" },
  ];
  assert.deepEqual(starters(rows).map((s) => s.id), ["meals", "groceries"]);
  assert.deepEqual(starters([]), []);
  assert.throws(() => starters([{ id: "nope", verdict: "disagree" }]));
});
