#!/usr/bin/env node
// Refreshes the exact versions and vendor-skill commits the packs pin (packs/*/pack.json →
// `versions`, `vendorSkills[].ref`) to the newest releases. Not shipped: `package.json` → `files`
// leaves `scripts/` out. Run weekly by .github/workflows/refresh-pins.yml, which tests the result
// and opens a pull request; run it by hand with --dry-run to see what is outdated.
//
//   node scripts/refresh-pins.mjs [--dry-run] [--json] [--root <dir>]
//
// Exit 0 when nothing changed or after writing; 1 on a real failure (registry or GitHub unreachable).
// In GitHub Actions it writes `changed`, `major` and `summary` (a Markdown file) to $GITHUB_OUTPUT
// and appends the table to $GITHUB_STEP_SUMMARY.

import { execFile } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);

function parseArgs(argv) {
  const args = { dryRun: false, json: false, root: resolve(dirname(fileURLToPath(import.meta.url)), "..") };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") args.dryRun = true;
    else if (a === "--json") args.json = true;
    else if (a === "--root") args.root = resolve(argv[++i] ?? fail("--root needs a folder."));
    else if (a.startsWith("--root=")) args.root = resolve(a.slice("--root=".length));
    else if (a === "--help" || a === "-h") {
      console.log("Usage: node scripts/refresh-pins.mjs [--dry-run] [--json] [--root <dir>]");
      process.exit(0);
    } else fail(`Unknown option: ${a}`);
  }
  return args;
}

function fail(message) {
  console.error(`refresh-pins: ${message}`);
  process.exit(1);
}

/** `1.2.3` (an optional `-pre` is kept apart) → numbers, or null when it isn't a plain version. */
function parseVersion(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(String(v).trim());
  return m ? { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ?? "" } : null;
}

function compare(a, b) {
  for (const k of ["major", "minor", "patch"]) if (a[k] !== b[k]) return a[k] - b[k];
  if (a.pre === b.pre) return 0;
  if (!a.pre) return 1; // a release is newer than its pre-release
  if (!b.pre) return -1;
  return a.pre < b.pre ? -1 : 1;
}

/** patch | minor | major. Under 1.0.0 a minor bump can break things, so it counts as major. */
function changeKind(from, to) {
  if (from.major !== to.major) return "major";
  if (from.major === 0) return from.minor !== to.minor ? "major" : "patch";
  if (from.minor !== to.minor) return "minor";
  return "patch";
}

async function withRetry(what, fn, attempts = 3) {
  let last;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
    }
  }
  throw new Error(`${what}: ${last?.message ?? last}`);
}

/** The version npm's `latest` tag points at. */
async function latestOnNpm(name) {
  const url = `https://registry.npmjs.org/${name.replace("/", "%2F")}/latest`;
  return withRetry(`npm registry, ${name}`, async () => {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    if (!body.version) throw new Error("no version in the answer");
    return body.version;
  });
}

/** The commit HEAD (the default branch) points at on GitHub; no token needed for public repositories. */
async function headOnGitHub(source) {
  return withRetry(`GitHub, ${source}`, async () => {
    const { stdout } = await run("git", ["ls-remote", `https://github.com/${source}`, "HEAD"], {
      timeout: 30000,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    });
    const sha = stdout.split(/\s+/)[0];
    if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error(`unexpected answer: ${stdout.trim() || "(empty)"}`);
    return sha;
  });
}

function packFiles(root) {
  const packs = join(root, "packs");
  if (!existsSync(packs)) fail(`No packs/ folder in ${root}.`);
  return readdirSync(packs, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(packs, d.name, "pack.json")))
    .map((d) => ({ id: d.name, file: join(packs, d.name, "pack.json") }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

const today = () => new Date().toISOString().slice(0, 10);
const short = (sha) => (sha ? sha.slice(0, 7) : "—");

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const report = { date: today(), dryRun: args.dryRun, changed: false, major: false, packs: [] };

  for (const { id, file } of packFiles(args.root)) {
    const pack = JSON.parse(readFileSync(file, "utf8"));
    const versions = pack.versions ?? {};
    const skills = pack.vendorSkills ?? [];
    const names = Object.keys(versions).filter((k) => !k.startsWith("_"));
    if (names.length === 0 && skills.length === 0) continue;

    const entry = { pack: id, file, changes: [], unchanged: [], skipped: [] };
    const [latest, heads] = await Promise.all([
      Promise.all(names.map((n) => latestOnNpm(n))),
      Promise.all(skills.map((g) => headOnGitHub(g.source))),
    ]);

    names.forEach((name, i) => {
      const from = versions[name];
      const to = latest[i];
      const a = parseVersion(from);
      const b = parseVersion(to);
      if (!a || !b) {
        entry.skipped.push({ name, from, to, why: "not a plain x.y.z version" });
        return;
      }
      const order = compare(b, a);
      if (order === 0) entry.unchanged.push({ name, version: from });
      else if (order < 0) entry.skipped.push({ name, from, to, why: "npm's latest is older than the pin; kept" });
      else {
        entry.changes.push({ type: "package", name, from, to, kind: changeKind(a, b) });
        versions[name] = to;
      }
    });

    skills.forEach((g, i) => {
      const to = heads[i];
      if (g.ref === to) entry.unchanged.push({ name: g.source, version: short(to) });
      else {
        entry.changes.push({ type: "skills", name: g.source, from: g.ref ?? "", to, kind: "commit" });
        g.ref = to;
      }
    });

    if (entry.changes.length) {
      report.changed = true;
      if (entry.changes.some((c) => c.kind === "major")) report.major = true;
      if (typeof versions._note === "string") {
        versions._note = /\d{4}-\d{2}-\d{2}/.test(versions._note)
          ? versions._note.replace(/\d{4}-\d{2}-\d{2}/, report.date)
          : `Pinned to the newest releases on ${report.date}. ${versions._note}`;
      }
      if (!args.dryRun) writeFileSync(file, JSON.stringify(pack, null, 2) + "\n");
    }
    report.packs.push(entry);
  }

  const md = markdown(report);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  if (process.env.GITHUB_OUTPUT) {
    const dir = process.env.RUNNER_TEMP || mkdtempSync(join(tmpdir(), "refresh-pins-"));
    const summary = join(dir, "refresh-pins-summary.md");
    writeFileSync(summary, md + "\n");
    appendFileSync(process.env.GITHUB_OUTPUT, `changed=${report.changed}\nmajor=${report.major}\nsummary=${summary}\n`);
  }

  if (args.json) console.log(JSON.stringify(report, null, 2));
  else console.log(md);
}

function markdown(report) {
  const lines = [];
  const changes = report.packs.flatMap((p) => p.changes.map((c) => ({ ...c, pack: p.pack })));
  if (!report.changed) {
    lines.push(`Every pinned version and vendor skill is current (${report.date}).`);
  } else {
    lines.push(`### Pinned versions${report.dryRun ? " (dry run, nothing written)" : ""}, ${report.date}`, "");
    lines.push("| Pack | Package or skills | Pinned | Newest | Change |", "|---|---|---|---|---|");
    for (const c of changes) {
      const [from, to] = c.type === "skills" ? [short(c.from), short(c.to)] : [c.from, c.to];
      lines.push(`| ${c.pack} | \`${c.name}\` | ${from} | ${to} | ${c.kind === "major" ? "**major**" : c.kind} |`);
    }
    if (report.major) lines.push("", "A **major** change can break the setup: read its release notes before merging.");
  }
  const skipped = report.packs.flatMap((p) => p.skipped.map((s) => ({ ...s, pack: p.pack })));
  if (skipped.length) {
    lines.push("", "Not changed:");
    for (const s of skipped) lines.push(`- ${s.pack}: \`${s.name}\` ${s.from} (npm: ${s.to}): ${s.why}`);
  }
  return lines.join("\n");
}

main().catch((e) => fail(e?.message ?? String(e)));
