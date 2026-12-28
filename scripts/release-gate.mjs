// Refuses a production (store) build until the things only people can settle are settled.
// EAS runs this before installing (package.json "eas-build-pre-install"); other profiles pass.
// The fee's terms are the client's words and live on the server; this checks the owner has said
// the server takes payments with them (master prompt section 6).
import { readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export function gateProblems(gate, app) {
  const p = [];
  if (!/^https:\/\/[^\s/]+\.[^\s/]+\/\S*$/.test(gate.privacyPolicyUrl ?? "")) p.push("privacyPolicyUrl: the public https address of the privacy policy");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gate.supportEmail ?? "") || /info@ramsatelec\.co\.za/i.test(gate.supportEmail ?? ""))
    p.push("supportEmail: a mailbox that receives mail (not info@ramsatelec.co.za)");
  if (gate.listingTextApprovedByClient !== true) p.push("listingTextApprovedByClient: the client has read docs/store/listing.md");
  if (gate.dataSafetyAndPrivacyLabelApprovedByOwner !== true) p.push("dataSafetyAndPrivacyLabelApprovedByOwner: the owner has checked both forms against the code");
  if (gate.serverTakingPaymentsWithClientTerms !== true) p.push("serverTakingPaymentsWithClientTerms: production takes payments with the client's own terms");
  if (gate.storeFingerprintsOnServer !== true) p.push("storeFingerprintsOnServer: the Android fingerprint and Apple Team ID are on the server, so the link opens the app");
  const e = app.expo ?? {};
  if (e.android?.package !== "za.co.ramsatelec.customer" || e.ios?.bundleIdentifier !== "za.co.ramsatelec.customer")
    p.push("app.json: the app id must stay za.co.ramsatelec.customer");
  if (!Number.isInteger(e.android?.versionCode) || !/^\d+$/.test(e.ios?.buildNumber ?? "")) p.push("app.json: versionCode and buildNumber must be set");
  return p;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const profile = process.env.EAS_BUILD_PROFILE ?? process.env.APP_BUILD_PROFILE ?? "";
  if (profile !== "production") {
    console.log(`Release gate: not a production build (${profile || "no profile"}), nothing to check.`);
  } else {
    const root = join(dirname(fileURLToPath(import.meta.url)), "..");
    const gate = JSON.parse(readFileSync(join(root, "store/release-gate.json"), "utf8"));
    const app = JSON.parse(readFileSync(join(root, "app.json"), "utf8"));
    const problems = gateProblems(gate, app);
    problems.forEach((x) => console.error(`Not ready: ${x}`));
    console.log(problems.length ? `Release gate: ${problems.length} item(s) open, build refused.` : "Release gate: ready.");
    process.exitCode = problems.length ? 1 : 0;
  }
}
