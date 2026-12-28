import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { gateProblems } from "./release-gate.mjs";

const app = JSON.parse(readFileSync(new URL("../app.json", import.meta.url), "utf8"));
const ready = {
  privacyPolicyUrl: "https://example.com/privacy",
  supportEmail: "help@example.com",
  listingTextApprovedByClient: true,
  dataSafetyAndPrivacyLabelApprovedByOwner: true,
  serverTakingPaymentsWithClientTerms: true,
  storeFingerprintsOnServer: true,
};

test("a filled-in gate and this app.json pass", () => {
  assert.deepEqual(gateProblems(ready, app), []);
});

test("the gate as committed refuses a production build", () => {
  const committed = JSON.parse(readFileSync(new URL("../store/release-gate.json", import.meta.url), "utf8"));
  assert.equal(gateProblems(committed, app).length, 5);
});

test("each item is checked", () => {
  assert.equal(gateProblems({ ...ready, privacyPolicyUrl: "http://example.com/p" }, app).length, 1);
  assert.equal(gateProblems({ ...ready, supportEmail: "info@ramsatelec.co.za" }, app).length, 1);
  assert.equal(gateProblems({ ...ready, listingTextApprovedByClient: "yes" }, app).length, 1);
  const moved = { expo: { ...app.expo, android: { ...app.expo.android, package: "com.example" } } };
  assert.equal(gateProblems(ready, moved).length, 1);
});

test("run as EAS does: production refused, preview allowed", () => {
  const script = new URL("./release-gate.mjs", import.meta.url).pathname;
  assert.throws(() => execFileSync("node", [script], { env: { ...process.env, EAS_BUILD_PROFILE: "production" }, stdio: "pipe" }));
  assert.match(execFileSync("node", [script], { env: { ...process.env, EAS_BUILD_PROFILE: "preview" } }).toString(), /not a production build/);
});
