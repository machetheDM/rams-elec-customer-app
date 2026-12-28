// Fails on any npm advisory in a package the app can actually ship (decision 0006).
//
// Why not just `npm audit --omit=dev`: expo-router lists the testing library as an OPTIONAL peer, so npm
// counts jest and its file-globbing packages as production once they are installed for tests. They never
// reach the app bundle. This walks package-lock.json from the app's own dependencies, following required
// dependencies and required peers only, and blocks on an advisory in anything it reaches.
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Node's lookup: node_modules/<name> in this package's folder, then each parent's, then the root. */
export function resolveIn(packages, fromPath, name) {
  let base = fromPath;
  for (;;) {
    const candidate = base ? `${base}/node_modules/${name}` : `node_modules/${name}`;
    if (packages[candidate]) return candidate;
    if (!base) return null;
    const i = base.lastIndexOf("/node_modules/");
    base = i === -1 ? "" : base.slice(0, i);
  }
}

/** Every lock-file path reachable from the root's dependencies, not dev, not optional peers. */
export function shippedPaths(lock) {
  const packages = lock.packages;
  const seen = new Set();
  const queue = [""];
  while (queue.length) {
    const path = queue.shift();
    const pkg = packages[path];
    const names = new Set([
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.optionalDependencies ?? {}),
      ...Object.keys(pkg.peerDependencies ?? {}).filter((n) => !pkg.peerDependenciesMeta?.[n]?.optional),
    ]);
    for (const name of names) {
      const found = resolveIn(packages, path, name);
      if (found && !seen.has(found)) {
        seen.add(found);
        queue.push(found);
      }
    }
  }
  return seen;
}

/** The advisories (from `npm audit --json`) whose installed copies include a shipped path. */
export function shippedFindings(audit, shipped) {
  return Object.values(audit.vulnerabilities ?? {})
    .filter((v) => (v.nodes ?? []).some((n) => shipped.has(n)))
    .map((v) => `${v.name} (${v.severity}): ${(v.nodes ?? []).filter((n) => shipped.has(n)).join(", ")}`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
  let raw;
  try {
    raw = execFileSync("npm", ["audit", "--json", "--omit=dev"], { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 });
  } catch (e) {
    raw = e.stdout; // npm audit exits 1 when it finds anything; the JSON is still on stdout
  }
  const audit = JSON.parse(raw);
  if (audit.error) {
    console.error(`npm audit could not run: ${audit.error.summary ?? JSON.stringify(audit.error)}`);
    process.exit(2);
  }
  const shipped = shippedPaths(lock);
  const findings = shippedFindings(audit, shipped);
  findings.forEach((f) => console.error(f));
  console.log(
    findings.length
      ? `${findings.length} advisory(ies) in shipped packages`
      : `No advisories in the ${shipped.size} shipped packages (${Object.keys(audit.vulnerabilities ?? {}).length} in test-only packages; see decision 0006)`,
  );
  process.exitCode = findings.length ? 1 : 0;
}
