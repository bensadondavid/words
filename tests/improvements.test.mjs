import test from "node:test";
import assert from "node:assert/strict";
import {
  answerPool,
  distractors,
  normalizeAnswer,
} from "../lib/study/practice.ts";
import { withinBudget } from "../lib/request-budget.ts";
import { offlineCards, offlineDeck } from "../lib/study/offline.ts";

test("quiz choices never repeat an equivalent answer", () => {
  const pool = answerPool(["L’Été", " l'été ", "a", "A", "b", "C", "d"]);
  assert.equal(pool.length, 5);
  for (let i = 0; i < 100; i++) {
    const options = distractors(pool, ["l'été"]).map(normalizeAnswer);
    assert.equal(new Set(options).size, 3);
    assert(!options.includes("l'été"));
  }
});

test("request budgets reset and are independent", () => {
  assert(withinBudget("a", 1, 0));
  assert(!withinBudget("a", 1, 59999));
  assert(withinBudget("b", 1, 59999));
  assert(withinBudget("a", 1, 60000));
});

test("offline cards contain escaped text and no private notes or identifiers", () => {
  const html = offlineCards([
    {
      id: "private-id",
      text: "<script>",
      language: "English",
      note: "private-note",
      translations: [{ language: "French", text: "<img>&" }],
    },
  ]);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /&lt;img&gt;&amp;/);
  assert.doesNotMatch(html, /<script|<img|private-note|private-id/);
});

test("offline decks exclude notes, identifiers and words without translations", () => {
  const word = {
    text: "bonjour",
    language: "fr",
    note: "not saved",
    id: "hidden",
    translations: [{ language: "en", text: "hello", id: "secret" }],
  };
  assert.deepEqual(offlineDeck([word, { ...word, translations: [] }]), [
    { prompt: "bonjour", language: "fr", answers: ["en · hello"] },
  ]);
});
