/**
 * Launch-readiness security scan for Milestone 11.
 *
 * 1. Scans the working tree for committed secrets.
 * 2. Fails if a real environment file is tracked by git.
 * 3. Runs `npm audit --omit=dev` and reports dependency vulnerabilities.
 *
 * Usage: node scripts/security-scan.mjs [--quiet]
 * Exit code 1 when a secret, a tracked env file, or an unaccepted high/critical
 * dependency finding is found. Accepted findings must be listed with an owner
 * reason and review date in scripts/security-allowlist.json.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { execFileSync, execSync } from "node:child_process";
import { basename, extname, join, relative } from "node:path";

const quiet = process.argv.includes("--quiet");
const root = process.cwd();

const SKIP_DIRS = new Set([
  ".git",
  ".next",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".vercel",
  ".turbo"
]);
const SKIP_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".ico", ".pdf",
  ".woff", ".woff2", ".ttf", ".otf", ".zip", ".gz", ".mp4", ".wav",
  ".lockb", ".tsbuildinfo"
]);
const MAX_BYTES = 1_000_000;

/**
 * Values that are intentionally public development placeholders. A match is
 * ignored when the captured secret contains one of these.
 */
const ALLOWED_VALUES = [
  "postgres",
  "development-otp-pepper",
  "development-payment-webhook-secret",
  "replace-with-a-long-random-secret",
  "example",
  "changeme",
  "placeholder"
];

const SECRET_PATTERNS = [
  { name: "AWS access key id", regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: "private key block", regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g },
  { name: "Stripe-style live key", regex: /\b[sp]k_live_[0-9a-zA-Z]{16,}\b/g },
  { name: "live payment provider key", regex: /\b(?:live|prod)_(?:secret|key)_[0-9a-zA-Z]{12,}\b/g },
  {
    name: "database URL with password",
    regex: /\bpostgres(?:ql)?:\/\/[^\s"'/]+:([^\s"'@/]{6,})@/g,
    capture: 1
  },
  {
    name: "hard-coded credential",
    regex: /\b(?:api[_-]?key|secret|password|passwd|token|private[_-]?key)\s*[:=]\s*["']([^"'\s]{16,})["']/gi,
    capture: 1
  }
];

function shouldSkipFile(name) {
  if (name.startsWith(".env")) return true; // env files are checked for tracking, not scanned
  if (SKIP_EXTENSIONS.has(extname(name).toLowerCase())) return true;
  return false;
}

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(join(dir, entry.name), files);
    } else if (entry.isFile() && !shouldSkipFile(entry.name)) {
      files.push(join(dir, entry.name));
    }
  }
  return files;
}

/**
 * Only scan files Git would commit: tracked files plus untracked files that are
 * not ignored. Local tooling that lives outside the repository (for example an
 * agent's `.claude/` or `.agents/` folder, generated clients and screenshot
 * output) cannot leak into a commit, so flagging it produces false positives.
 */
function committableFiles() {
  const listed = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
  );
  return listed
    .split("\0")
    .filter(Boolean)
    .filter((path) => !shouldSkipFile(basename(path)))
    .map((path) => join(root, path));
}

const scannedFiles = (() => {
  try {
    return committableFiles();
  } catch {
    console.warn("warn - not a git checkout; scanning the working tree instead");
    return walk(root);
  }
})();

function mask(value) {
  if (value.length <= 6) return "***";
  return `${value.slice(0, 4)}…${value.slice(-2)}`;
}

const findings = [];

for (const file of scannedFiles) {
  let content;
  try {
    if (statSync(file).size > MAX_BYTES) continue;
    content = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  if (content.includes("\u0000")) continue; // binary
  const lines = content.split(/\r?\n/);
  for (const { name, regex, capture } of SECRET_PATTERNS) {
    regex.lastIndex = 0;
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (line.length > 2000) continue;
      for (const match of line.matchAll(regex)) {
        const secret = match[capture ?? 0];
        if (ALLOWED_VALUES.some((allowed) => secret.toLowerCase().includes(allowed))) continue;
        findings.push({
          type: "secret",
          rule: name,
          file: relative(root, file),
          line: index + 1,
          preview: mask(secret)
        });
      }
    }
  }
}

function git(args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

let trackedEnv = [];
try {
  trackedEnv = git(["ls-files"])
    .split(/\r?\n/)
    .filter((path) => /(^|\/)\.env($|\.)/.test(path))
    .filter((path) => !/\.(example|sample|template)$/.test(path));
} catch {
  console.warn("warn - not a git checkout; skipped tracked-env check");
}

for (const path of trackedEnv) {
  findings.push({ type: "tracked-env", rule: "environment file committed to git", file: path });
}

function audit() {
  // Constant command string: no user input is interpolated, and a string form
  // avoids the shell-plus-args spawn deprecation on Windows.
  const command = "npm audit --omit=dev --json";
  let raw = "";
  try {
    raw = execSync(command, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 10 * 1024 * 1024
    });
  } catch (error) {
    // npm audit exits non-zero whenever it finds vulnerabilities; the JSON is
    // still on stdout, so only treat a missing payload as unavailable.
    raw = error?.stdout?.toString?.() ?? "";
    if (!raw.trim()) return { available: false };
  }
  try {
    const report = JSON.parse(raw);
    const vulnerabilities = Object.values(report.vulnerabilities ?? {}).map((item) => ({
      name: item.name,
      severity: item.severity,
      direct: Boolean(item.isDirect),
      fix: item.fixAvailable ? item.fixAvailable.name ?? true : null
    }));
    return { available: true, vulnerabilities, counts: report.metadata?.vulnerabilities ?? {} };
  } catch {
    return { available: false };
  }
}

const auditResult = audit();

const allowlist = (() => {
  try {
    const parsed = JSON.parse(readFileSync(join(root, "scripts/security-allowlist.json"), "utf8"));
    return Array.isArray(parsed.accepted) ? parsed.accepted : [];
  } catch {
    return [];
  }
})();

function acceptance(item) {
  const now = Date.now();
  return allowlist.find(
    (entry) =>
      entry.package === item.name &&
      entry.severity === item.severity &&
      typeof entry.until === "string" &&
      Date.parse(entry.until) >= now
  );
}

const vulnerable = auditResult.available ? auditResult.vulnerabilities ?? [] : [];
const blocking = vulnerable.filter(
  (item) => (item.severity === "critical" || item.severity === "high") && !acceptance(item)
);

function report() {
  console.log("Security scan");
  console.log(`- files scanned: ${scannedFiles.length}`);

  if (findings.length === 0) {
    console.log("ok - no committed secrets or tracked env files");
  } else {
    for (const finding of findings) {
      if (finding.type === "tracked-env") {
        console.log(`FAIL - env file tracked by git: ${finding.file}`);
      } else {
        console.log(
          `FAIL - ${finding.rule} in ${finding.file}:${finding.line} (${finding.preview})`
        );
      }
    }
  }

  if (!auditResult.available) {
    console.log("warn - dependency audit unavailable (no registry access); run before release");
  } else if ((auditResult.vulnerabilities ?? []).length === 0) {
    console.log("ok - no known dependency vulnerabilities");
  } else {
    console.log(
      `dependencies: ${auditResult.counts.critical ?? 0} critical, ${auditResult.counts.high ?? 0} high, ${auditResult.counts.moderate ?? 0} moderate`
    );
    for (const item of auditResult.vulnerabilities) {
      const accepted = acceptance(item);
      const fix = item.fix ? `, fix: ${item.fix}` : ", no fix";
      console.log(
        `- ${item.severity} ${item.name}${item.direct ? " (direct)" : ""}${fix}`
      );
      if (accepted) {
        console.log(`  accepted until ${accepted.until}: ${accepted.reason}`);
      }
    }
  }
}

if (!quiet) report();

const unacceptedHigh = blocking.filter((item) => item.severity === "high");
const criticals = blocking.filter((item) => item.severity === "critical");
const failed = findings.length > 0 || criticals.length > 0 || unacceptedHigh.length > 0;

if (failed) {
  if (quiet) report();
  console.error("\nSecurity scan failed. See findings above.");
  process.exit(1);
}

console.log("\nSecurity scan passed.");
