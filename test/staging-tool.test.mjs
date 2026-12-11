import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// The web-app template's staging tool: it may only ever target staging, and never prints a value.
const TOOL = fileURLToPath(new URL("../packs/web-app/files/.claude/tooling/supabase-staging.mjs", import.meta.url));
const REF = "abcdefghijklmnopqrst";
const SECRET = "re_this-value-must-never-be-printed";

function project(stagingEnv) {
  const dir = mkdtempSync(join(tmpdir(), "specpilot-staging-"));
  if (stagingEnv !== undefined) writeFileSync(join(dir, ".env.staging.local"), stagingEnv);
  return dir;
}
const run = (cwd, ...args) => {
  const res = spawnSync(process.execPath, [TOOL, ...args], { cwd, encoding: "utf8" });
  return { status: res.status, out: res.stdout + res.stderr };
};
const stagingEnv = `NEXT_PUBLIC_SUPABASE_URL=https://${REF}.supabase.co\nRESEND_API_KEY="${SECRET}"\n# a comment\n`;

test("staging tool: refuses without the staging env file or a command", () => {
  const dir = project();
  assert.match(run(dir, "check").out, /\.env\.staging\.local is missing/);
  assert.equal(run(dir, "check").status, 1);
  assert.match(run(project(stagingEnv), "deploy-everything").out, /Usage:/);
});

test("staging tool: targets the ref from NEXT_PUBLIC_SUPABASE_URL, or SUPABASE_STAGING_REF", () => {
  const push = run(project(stagingEnv), "push", "--plan");
  assert.equal(push.status, 0, push.out);
  assert.match(push.out, new RegExp(`db push --remote=${REF} --dry-run`));
  assert.match(push.out, new RegExp(`db push --remote=${REF} --yes`));
  assert.doesNotMatch(push.out, /include-seed|include-all|--prune|--linked|--project-ref/);

  const other = "zyxwvutsrqponmlkjihg";
  const override = run(project(`SUPABASE_STAGING_REF=${other}\nNEXT_PUBLIC_SUPABASE_URL=https://${REF}.supabase.co\n`), "check", "--plan");
  assert.match(override.out, new RegExp(`--remote=${other}`));

  const custom = run(project("NEXT_PUBLIC_SUPABASE_URL=https://db.example.com\n"), "check", "--plan");
  assert.equal(custom.status, 1);
  assert.match(custom.out, /add SUPABASE_STAGING_REF/);
});

test("staging tool: refuses when production points at the same project", () => {
  const dir = project(stagingEnv);
  writeFileSync(join(dir, ".env.production.local"), `NEXT_PUBLIC_SUPABASE_URL=https://${REF}.supabase.co\n`);
  const res = run(dir, "push", "--plan");
  assert.equal(res.status, 1);
  assert.match(res.out, /only changes staging/);
});

test("staging tool: secrets are set by name, and no value is ever printed", () => {
  const dir = project(stagingEnv);
  const ok = run(dir, "secrets", "RESEND_API_KEY", "--plan");
  assert.equal(ok.status, 0, ok.out);
  assert.match(ok.out, /secrets set --env-file <only these names>/);
  assert.doesNotMatch(ok.out, new RegExp(SECRET));

  const missing = run(dir, "secrets", "RESEND_API_KEY", "SEND_EMAIL_HOOK_SECRET", "--plan");
  assert.equal(missing.status, 1);
  assert.match(missing.out, /no value for: SEND_EMAIL_HOOK_SECRET/);
  assert.doesNotMatch(missing.out, new RegExp(SECRET));

  assert.match(run(dir, "secrets", "SUPABASE_URL", "--plan").out, /Not allowed as secret names/);
});

test("staging tool: functions must exist and be named", () => {
  const dir = project(stagingEnv);
  assert.match(run(dir, "functions", "--plan").out, /Name the functions/);
  assert.match(run(dir, "functions", "auth-email", "--plan").out, /supabase\/functions\/auth-email doesn't exist/);
  mkdirSync(join(dir, "supabase", "functions", "auth-email"), { recursive: true });
  const ok = run(dir, "functions", "auth-email", "--plan");
  assert.equal(ok.status, 0, ok.out);
  assert.match(ok.out, new RegExp(`functions deploy auth-email --remote=${REF} --yes`));
  assert.match(run(dir, "functions", "../etc", "--plan").out, /isn't a function name/);
});
