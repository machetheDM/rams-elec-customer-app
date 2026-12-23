import assert from "node:assert/strict";
import { test } from "node:test";
import { checkMarkdown, missingAppChecks } from "./check-docs.mjs";

const all = () => true;
const none = () => false;

test("a broken relative link is a problem; web links and anchors are not checked", () => {
  assert.equal(checkMarkdown("[a](missing.md)", none).length, 1);
  assert.equal(checkMarkdown("[a](https://example.com) [b](#here)", none).length, 0);
  assert.equal(checkMarkdown("[a](there.md#part)", (t) => t === "there.md").length, 0);
});

test("a WIRED row needs a named proof", () => {
  assert.equal(checkMarkdown("| Backups | WIRED |", all).length, 1);
  assert.equal(checkMarkdown("| Backups | WIRED, `docs/backups.md` |", all).length, 0);
  assert.equal(checkMarkdown("| Backups | PLANNED |", all).length, 0);
});

test("code blocks are left alone", () => {
  assert.equal(checkMarkdown("```\n[a](missing.md)\n```", none).length, 0);
});

test("app code cannot arrive without its checks", () => {
  assert.equal(missingAppChecks(false, "").length, 0);
  assert.equal(missingAppChecks(true, "").length, 4);
  assert.equal(missingAppChecks(true, "npm run lint npm run typecheck npm test npm audit").length, 0);
});
