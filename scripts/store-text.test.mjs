// The store texts fit each store's limits and keep the honesty rules (CLAUDE.md).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const listing = JSON.parse(readFileSync(new URL("../store/listing.json", import.meta.url), "utf8"));
const g = listing.googlePlay;
const a = listing.appStore;

test("Google Play limits: title 30, short 80, full 4000", () => {
  assert.ok(g.title.length <= 30);
  assert.ok(g.shortDescription.length <= 80);
  assert.ok(g.fullDescription.length <= 4000);
});

test("App Store limits: name 30, subtitle 30, promotional 170, keywords 100", () => {
  assert.ok(a.name.length <= 30);
  assert.ok(a.subtitle.length <= 30);
  assert.ok(a.promotionalText.length <= 170);
  assert.ok(a.keywords.length <= 100);
});

test("no prices, ratings, counts or response-time promises", () => {
  const all = JSON.stringify({ googlePlay: g, appStore: a });
  assert.doesNotMatch(all, /\bR\s?\d/); // a rand amount
  assert.doesNotMatch(all, /\d+\s?(stars?|reviews?|customers|minutes|hours)|\b24\/7\b|fastest|best|#1|guarantee/i);
  assert.doesNotMatch(all, /info@ramsatelec\.co\.za/);
});
