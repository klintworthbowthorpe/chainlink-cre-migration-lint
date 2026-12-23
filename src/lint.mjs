// Zero-dependency Chainlink Automation v1/v2.1 -> CRE migration & IReceiver auth linter.
// Pure Node.js >= 22 built-ins only. Read-only, deterministic, no network calls.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SIG_PATH = path.resolve(__dirname, "../data/legacy-signatures.json");
const SCAN_EXTS = new Set([".sol", ".ts", ".mts", ".js", ".mjs", ".json", ".yml", ".yaml", ".env"]);
const IGNORED_DIRS = new Set([".git", "node_modules", "out", "cache", "dist", "build"]);

export function loadSignatures(customPath = SIG_PATH) {
  return JSON.parse(fs.readFileSync(customPath, "utf8"));
}

export function lintText(text, fileLabel, sigs = loadSignatures()) {
  const findings = [];
  const lines = String(text).split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    const lower = line.toLowerCase();

    // Rule 1: LEGACY_AUTOMATION_INTERFACE (CRITICAL)
    for (const item of sigs.legacyInterfaces) {
      if (lower.includes(item.match.toLowerCase())) {
        findings.push({
          file: fileLabel,
          line: i + 1,
          severity: "CRITICAL",
          ruleId: "LEGACY_AUTOMATION_INTERFACE",
          evidence: `${item.label}: ${line.trim().slice(0, 110)}`,
          fix: item.fix
        });
      }
    }

    // Rule 2: RETIRED_REGISTRY_OR_ENV (CRITICAL)
    for (const item of sigs.retiredRegistryPatterns) {
      if (lower.includes(item.match.toLowerCase())) {
        findings.push({
          file: fileLabel,
          line: i + 1,
          severity: "CRITICAL",
          ruleId: "RETIRED_REGISTRY_OR_ENV",
          evidence: `${item.label}: ${line.trim().slice(0, 110)}`,
          fix: item.fix
        });
      }
    }
  }

  // Rule 3: CRE_RECEIVER_AUTH_MISSING (HIGH)
  // Detects function onReport(...) handlers missing forwarder OR workflowId/workflowOwner validation.
  const onReportMatch = /function\s+onReport\s*\(/i.exec(text);
  if (onReportMatch) {
    const idx = onReportMatch.index;
    const lineNo = text.slice(0, idx).split(/\r?\n/).length;
    const hasForwarderCheck = /(?:msg\.sender\s*==\s*[a-zA-Z0-9_]*forwarder|onlyForwarder|s_forwarder|i_forwarder)/i.test(text);
    const hasWorkflowCheck = /(?:workflowId|workflowOwner|expectedWorkflow|s_workflow)/i.test(text);
    if (!hasForwarderCheck || !hasWorkflowCheck) {
      const missing = [
        !hasForwarderCheck ? "msg.sender == forwarder" : null,
        !hasWorkflowCheck ? "workflowId/workflowOwner metadata check" : null
      ].filter(Boolean).join(" and ");
      findings.push({
        file: fileLabel,
        line: lineNo,
        severity: "HIGH",
        ruleId: "CRE_RECEIVER_AUTH_MISSING",
        evidence: `onReport() handler is missing ${missing}.`,
        fix: "Verify msg.sender == forwarder AND validate expected workflowId/workflowOwner inside onReport() before state changes."
      });
    }
  }

  return findings;
}

function collectFiles(targetPath, out = []) {
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) return [targetPath];
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = path.join(targetPath, entry.name);
    if (entry.isDirectory()) collectFiles(full, out);
    else if (entry.isFile() && SCAN_EXTS.has(path.extname(entry.name))) out.push(full);
  }
  return out.sort();
}

export function lintPath(targetPath, sigs = loadSignatures()) {
  const resolved = path.resolve(targetPath);
  const stat = fs.statSync(resolved);
  const baseDir = stat.isDirectory() ? resolved : path.dirname(resolved);
  const files = collectFiles(resolved);
  const findings = [];

  for (const file of files) {
    const rel = path.relative(baseDir, file).replaceAll(path.sep, "/");
    findings.push(...lintText(fs.readFileSync(file, "utf8"), rel, sigs));
  }

  const rank = { CRITICAL: 0, HIGH: 1 };
  findings.sort((a, b) => rank[a.severity] - rank[b.severity] || a.file.localeCompare(b.file) || a.line - b.line || a.ruleId.localeCompare(b.ruleId));

  return {
    tool: "chainlink-cre-migration-lint",
    version: "0.1.0",
    target: path.basename(resolved),
    filesScanned: files.length,
    status: findings.length === 0 ? "PASS" : "FAIL",
    summary: {
      critical: findings.filter((f) => f.severity === "CRITICAL").length,
      high: findings.filter((f) => f.severity === "HIGH").length,
      total: findings.length
    },
    findings
  };
}

// CLI: node src/lint.mjs <file-or-dir>
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = process.argv[2] || ".";
  const result = lintPath(target);
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.status === "PASS" ? 0 : 1);
}
