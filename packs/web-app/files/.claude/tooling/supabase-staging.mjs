#!/usr/bin/env node
// Staging's Supabase project, and only staging: its database changes, Edge Functions and their secrets.
//
//   node .claude/tooling/supabase-staging.mjs check                 logged in? staging reachable? what's pending (changes nothing)
//   node .claude/tooling/supabase-staging.mjs push                  dry run, then the pending migrations (never the seed)
//   node .claude/tooling/supabase-staging.mjs functions <name>...   deploys the named Edge Functions
//   node .claude/tooling/supabase-staging.mjs secrets <NAME>...     copies these names' values from .env.staging.local
//                                                                   to the functions' secrets on staging
//   add --plan to any of them: prints the commands it would run, runs nothing
//
// The target is read from .env.staging.local: SUPABASE_STAGING_REF, or else the project in
// NEXT_PUBLIC_SUPABASE_URL (https://<ref>.supabase.co). Nothing else can be targeted, so this tool is
// what .claude/settings.json allows, while the raw `supabase db push`, `functions deploy`, `secrets set`
// and `link` stay denied. A project whose .env.production.local points at the same ref is refused.
//
// Credentials: the CLI login (`pnpm exec supabase login`) or SUPABASE_ACCESS_TOKEN. The database password
// isn't needed (the CLI creates a temporary login role); SUPABASE_DB_PASSWORD is passed on only if the
// file has it. No value from the file is ever printed. A function's JWT check is set in the Supabase
// config (`verify_jwt`), never with a flag here; `--prune` is never used.
//
// Part of Specpilot's web-app template: change it in Specpilot, not in a project.

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const STAGING_FILE = ".env.staging.local";
const PRODUCTION_FILE = ".env.production.local";
const REF = /^[a-z]{20}$/;
const FUNCTION_NAME = /^[A-Za-z][A-Za-z0-9_-]*$/;
const SECRET_NAME = /^[A-Z_][A-Z0-9_]*$/;
const PASSED_ON = ["SUPABASE_ACCESS_TOKEN", "SUPABASE_DB_PASSWORD"];

const args = process.argv.slice(2);
const plan = args.includes("--plan");
const [command, ...rest] = args.filter((a) => a !== "--plan");

function fail(message) {
  console.error(message);
  process.exit(1);
}

/** KEY=value lines; quotes around a value are removed; comments and blank lines skipped. */
function readEnvFile(file) {
  const values = {};
  for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim().replace(/^export\s+/, "");
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    let value = line.slice(eq + 1).trim();
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    values[line.slice(0, eq).trim()] = value;
  }
  return values;
}

function refOf(values, file) {
  if (values.SUPABASE_STAGING_REF) return values.SUPABASE_STAGING_REF;
  const url = values.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) fail(`${file} has neither SUPABASE_STAGING_REF nor NEXT_PUBLIC_SUPABASE_URL, so the staging project is unknown.`);
  try {
    const host = new URL(url).hostname;
    if (host.endsWith(".supabase.co")) return host.split(".")[0];
  } catch {
    // reported below
  }
  return fail(`NEXT_PUBLIC_SUPABASE_URL in ${file} isn't a <ref>.supabase.co address: add SUPABASE_STAGING_REF=<ref> to ${file}.`);
}

function usage() {
  return "Usage: node .claude/tooling/supabase-staging.mjs <check | push | functions <name>... | secrets <NAME>...> [--plan]";
}

if (!["check", "push", "functions", "secrets"].includes(command)) fail(usage());
if (!existsSync(STAGING_FILE)) fail(`${STAGING_FILE} is missing: it holds the staging project's values (run this from the project folder).`);

const staging = readEnvFile(STAGING_FILE);
const ref = refOf(staging, STAGING_FILE);
if (!REF.test(ref)) fail(`"${ref}" isn't a Supabase project ref (20 lowercase letters).`);
if (existsSync(PRODUCTION_FILE)) {
  const production = readEnvFile(PRODUCTION_FILE);
  if (production.SUPABASE_STAGING_REF === ref || (production.NEXT_PUBLIC_SUPABASE_URL ?? "").includes(`//${ref}.`)) {
    fail(`${PRODUCTION_FILE} points at the same project (${ref}). Refused: this tool only changes staging.`);
  }
}

const childEnv = { ...process.env };
delete childEnv.SUPABASE_YES; // approval comes from the command itself, never from the shell
delete childEnv.SUPABASE_PROJECT_ID; // it would win over the link file; the target is always --remote=<ref>
for (const name of PASSED_ON) if (staging[name]) childEnv[name] = staging[name];

const isWindows = process.platform === "win32";
const bin = join("node_modules", ".bin", isWindows ? "supabase.cmd" : "supabase");
const quote = (a) => (isWindows && /[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);

/** Runs one CLI command with its output shown; stops the tool when it fails. */
function supabase(cliArgs, { shown = cliArgs, hint = "" } = {}) {
  console.log(`$ supabase ${shown.join(" ")}`);
  if (plan) return "";
  if (!existsSync(bin)) fail("The Supabase CLI isn't installed in this project: run `pnpm install`.");
  const res = spawnSync(bin, cliArgs.map(quote), { env: childEnv, stdio: "inherit", shell: isWindows });
  if (res.status !== 0) {
    fail(`Stopped: \`supabase ${shown.join(" ")}\` failed (exit ${res.status ?? res.signal}). Nothing after it ran.${hint ? ` ${hint}` : ""}`);
  }
}

const LOGIN_HINT =
  "If it says the access token is missing or the project isn't found: log in with `pnpm exec supabase login` (the account that owns staging), or set SUPABASE_ACCESS_TOKEN.";

const remote = `--remote=${ref}`;
console.log(`Staging project: ${ref}${plan ? " (plan only: nothing runs)" : ""}`);

if (command === "check") {
  supabase(["migration", "list", remote], { hint: LOGIN_HINT });
  supabase(["db", "push", remote, "--dry-run"]);
  supabase(["functions", "list", remote]);
  supabase(["secrets", "list", remote]);
  console.log("Staging is reachable. Nothing was changed.");
}

if (command === "push") {
  supabase(["db", "push", remote, "--dry-run"], { hint: LOGIN_HINT });
  supabase(["db", "push", remote, "--yes"]);
  supabase(["migration", "list", remote]);
  console.log("Staging's database has every migration. The seed was not pushed.");
}

if (command === "functions") {
  if (rest.length === 0) fail("Name the functions to deploy: functions <name>...");
  for (const name of rest) {
    if (!FUNCTION_NAME.test(name)) fail(`"${name}" isn't a function name.`);
    if (!existsSync(join("supabase", "functions", name))) fail(`supabase/functions/${name} doesn't exist.`);
  }
  supabase(["functions", "deploy", ...rest, remote, "--yes"]);
  console.log(`Deployed to staging: ${rest.join(", ")}.`);
}

if (command === "secrets") {
  if (rest.length === 0) fail("Name the secrets to set: secrets <NAME>...");
  const bad = rest.filter((n) => !SECRET_NAME.test(n) || n.startsWith("SUPABASE_"));
  if (bad.length) fail(`Not allowed as secret names: ${bad.join(", ")} (Supabase reserves names starting with SUPABASE_).`);
  const missing = rest.filter((n) => !staging[n]);
  if (missing.length) fail(`${STAGING_FILE} has no value for: ${missing.join(", ")}. Add the line(s), then run this again.`);
  const dir = mkdtempSync(join(tmpdir(), "supabase-staging-"));
  const file = join(dir, "secrets.env");
  try {
    if (!plan) writeFileSync(file, rest.map((n) => `${n}=${staging[n]}`).join("\n") + "\n", { mode: 0o600 });
    supabase(["secrets", "set", "--env-file", file, remote, "--yes"], { shown: ["secrets", "set", "--env-file", "<only these names>", remote, "--yes"] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  console.log(`Set on staging (names only): ${rest.join(", ")}.`);
}
