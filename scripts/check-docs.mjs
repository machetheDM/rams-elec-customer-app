// Checks the documents, which are the product of Phase 0:
//  1. every relative link points at a file that exists;
//  2. a table row claiming WIRED or CONFIGURED names something in `backticks` as its proof (rule ALL-1);
//  3. app code never arrives without its own checks in CI.
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SKIP = new Set([".git", "node_modules"]);

export function markdownFiles(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((e) => {
    if (SKIP.has(e.name)) return [];
    const path = join(root, e.name);
    if (e.isDirectory()) return markdownFiles(path);
    return e.name.endsWith(".md") ? [path] : [];
  });
}

export function checkMarkdown(text, exists) {
  const problems = [];
  let fenced = false;
  text.split("\n").forEach((line, i) => {
    if (line.startsWith("```")) fenced = !fenced;
    if (fenced) return;
    for (const [, target] of line.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:|tel:|#)/.test(target)) continue;
      if (!exists(target.split("#")[0])) problems.push(`line ${i + 1}: broken link ${target}`);
    }
    if (line.startsWith("|") && /\b(WIRED|CONFIGURED)\b/.test(line) && !/`[^`]+`/.test(line))
      problems.push(`line ${i + 1}: WIRED or CONFIGURED without a file that proves it`);
  });
  return problems;
}

export function missingAppChecks(hasPackageJson, workflow) {
  if (!hasPackageJson) return [];
  return ["npm run lint", "npm run typecheck", "npm test", "npm audit"]
    .filter((command) => !workflow.includes(command))
    .map((command) => `package.json exists but ci.yml does not run "${command}"`);
}

export function checkRepository(root) {
  const problems = markdownFiles(root).flatMap((file) =>
    checkMarkdown(readFileSync(file, "utf8"), (t) => existsSync(join(dirname(file), t)))
      .map((p) => `${relative(root, file)}: ${p}`));
  const workflow = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
  return [...problems, ...missingAppChecks(existsSync(join(root, "package.json")), workflow)];
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const problems = checkRepository(root);
  problems.forEach((p) => console.error(p));
  console.log(problems.length ? `${problems.length} problem(s)` : `Documents OK (${markdownFiles(root).length} files)`);
  process.exitCode = problems.length ? 1 : 0;
}
