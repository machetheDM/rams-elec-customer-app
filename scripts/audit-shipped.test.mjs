import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveIn, shippedFindings, shippedPaths } from "./audit-shipped.mjs";

const lock = {
  packages: {
    "": { dependencies: { app: "1" }, devDependencies: { jest: "1" } },
    "node_modules/app": { dependencies: { lib: "1" }, peerDependencies: { tester: "*", react: "*" }, peerDependenciesMeta: { tester: { optional: true } } },
    "node_modules/lib": { dependencies: { inner: "2" } },
    "node_modules/lib/node_modules/inner": {},
    "node_modules/inner": {},
    "node_modules/react": {},
    "node_modules/tester": { dependencies: { jest: "1" } },
    "node_modules/jest": { dependencies: { glob: "1" } },
    "node_modules/glob": {},
  },
};

test("resolves nested copies before hoisted ones", () => {
  assert.equal(resolveIn(lock.packages, "node_modules/lib", "inner"), "node_modules/lib/node_modules/inner");
  assert.equal(resolveIn(lock.packages, "node_modules/app", "inner"), "node_modules/inner");
  assert.equal(resolveIn(lock.packages, "node_modules/app", "missing"), null);
});

test("follows dependencies and required peers, not dev or optional peers", () => {
  const shipped = shippedPaths(lock);
  assert.deepEqual([...shipped].sort(), ["node_modules/app", "node_modules/lib", "node_modules/lib/node_modules/inner", "node_modules/react"]);
});

test("an advisory counts only when a shipped copy is affected", () => {
  const shipped = shippedPaths(lock);
  const audit = {
    vulnerabilities: {
      glob: { name: "glob", severity: "high", nodes: ["node_modules/glob"] },
      inner: { name: "inner", severity: "low", nodes: ["node_modules/inner", "node_modules/lib/node_modules/inner"] },
    },
  };
  assert.deepEqual(shippedFindings(audit, shipped), ["inner (low): node_modules/lib/node_modules/inner"]);
});
