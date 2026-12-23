import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lintPath } from "../src/lint.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

// 1. CRE-ready receiver -> PASS (0 findings) + determinism
const clean1 = lintPath(path.join(root, "fixtures/cre-ready.sol"));
const clean2 = lintPath(path.join(root, "fixtures/cre-ready.sol"));
assert.deepEqual(clean1, clean2, "Linter must be deterministic");
assert.equal(clean1.status, "PASS");
assert.equal(clean1.summary.total, 0);
console.log(`PASS cre-ready.sol -> ${clean1.status} (0 findings)`);

// 2. Legacy upkeep + unauth onReport -> FAIL hitting ALL 3 rules
const legacy = lintPath(path.join(root, "fixtures/legacy-upkeep.sol"));
assert.equal(legacy.status, "FAIL");
const rules = new Set(legacy.findings.map((f) => f.ruleId));
for (const expected of ["LEGACY_AUTOMATION_INTERFACE", "RETIRED_REGISTRY_OR_ENV", "CRE_RECEIVER_AUTH_MISSING"]) {
  assert.ok(rules.has(expected), `Missing expected rule ${expected}`);
}
console.log(`PASS legacy-upkeep.sol -> ${legacy.status} (critical=${legacy.summary.critical} high=${legacy.summary.high} rules=${[...rules].sort().join(",")})`);

// 3. Directory scan -> FAIL
const dirRes = lintPath(path.join(root, "fixtures"));
assert.equal(dirRes.status, "FAIL");
assert.equal(dirRes.filesScanned, 2);
console.log(`PASS fixtures/ dir scan -> ${dirRes.status} (files=${dirRes.filesScanned} findings=${dirRes.summary.total})`);

// 4. Built-in hygiene scan
const forbidden = [
  /gmail\.com/i,
  /linkedin\.com/i,
  /¥99|99元|砖块儿|zhuankuai/i,
  /private[_-]?key\s*=\s*["'][^"']+["']/i,
  /\b(?:minor|under\s*18|未成年|teenager)\b/i
];
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}
for (const file of walk(root)) {
  if (path.resolve(file) === fileURLToPath(import.meta.url)) continue;
  const text = fs.readFileSync(file, "utf8");
  for (const re of forbidden) {
    assert.ok(!re.test(text), `Hygiene violation (${re}) in ${path.relative(root, file)}`);
  }
}
console.log("PASS hygiene scan -> CLEAN (0 forbidden hits)");
console.log("\nAll 4 chainlink-cre-migration-lint checks passed (0 dependencies).");
