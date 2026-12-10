// The whole path a user takes: create a real project, check what's in it, run it, update it.
// Slow (about a minute) and needs the network, so it runs only with SPECPILOT_E2E=1:
//   pnpm test:e2e
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const skip = !process.env.SPECPILOT_E2E && "set SPECPILOT_E2E=1 to run (pnpm test:e2e)";

describe("a new web app project", { skip }, () => {
  let root, app, output;
  const read = (rel) => readFileSync(join(app, rel), "utf8");
  const sh = (cmd, args) => spawnSync(cmd, args, { cwd: app, encoding: "utf8", shell: process.platform === "win32" });

  before(() => {
    root = mkdtempSync(join(tmpdir(), "specpilot-e2e-"));
    const res = spawnSync(
      process.execPath,
      [CLI, "e2e-app", "--type", "web-app", "--stack", "nextjs-supabase", "--extensions", "none", "--yes"],
      { cwd: root, encoding: "utf8", timeout: 600_000 },
    );
    output = res.stdout + res.stderr;
    assert.equal(res.status, 0, output);
    app = join(root, "e2e-app");
  });
  after(() => rmSync(root, { recursive: true, force: true }));

  test("every step and every check passes, with no warnings", () => {
    assert.match(output, /lint ✓ · typecheck ✓ · format ✓ · build ✓/);
    assert.doesNotMatch(output, /failed|✗|▲/);
  });

  test("the starter code and the workflow are in place", () => {
    for (const rel of [
      "src/lib/supabase/client.ts",
      "src/lib/supabase/server.ts",
      "src/lib/supabase/proxy.ts",
      "src/proxy.ts",
      "src/lib/env.ts",
      "src/lib/logger.ts",
      "src/styles/globals.css",
      "src/components/ui/button.tsx",
      "supabase",
      "AGENTS.md",
      "CLAUDE.md",
      ".claude/settings.json",
      ".claude/commands/plan-project.md",
      ".claude/agents/implementer.md",
      ".claude/skills/discovery-questions/SKILL.md",
      ".claude/skills/supabase/SKILL.md",
      ".vscode/extensions.json",
      ".specpilot/manifest.json",
    ]) {
      assert.ok(existsSync(join(app, rel)), `${rel} is missing`);
    }
    assert.ok(!existsSync(join(app, "src/app/globals.css")), "globals.css should live in src/styles/");
    assert.match(read("AGENTS.md"), /^# Spec-driven workflow \(Specpilot\)/);
    assert.match(read("AGENTS.md"), /BEGIN:nextjs-agent-rules/);
  });

  test("Tech.md records the stack as decided, with real versions", () => {
    const tech = read("docs/constitution/Tech.md");
    assert.doesNotMatch(tech, /\{\{/);
    assert.match(tech, /Next\.js[^\n]*\| 16\.\d+\.\d+ +\| Decided/);
    assert.match(tech, /Supabase: Postgres[^\n]*Decided/);
  });

  test("versions are pinned exactly, skills to commits", () => {
    const pkg = JSON.parse(read("package.json"));
    for (const name of ["@supabase/supabase-js", "@supabase/ssr", "zod"]) {
      assert.match(pkg.dependencies[name], /^\d/, `${name} isn't pinned`);
    }
    const lock = JSON.parse(read("skills-lock.json")).skills;
    assert.equal(Object.keys(lock).length, 6);
    for (const [name, entry] of Object.entries(lock)) assert.match(entry.ref ?? "", /^[0-9a-f]{40}$/, name);
  });

  test("it's a clean git repository with one commit on main", () => {
    assert.equal(sh("git", ["status", "--porcelain"]).stdout.trim(), "");
    assert.equal(sh("git", ["rev-parse", "--abbrev-ref", "HEAD"]).stdout.trim(), "main");
    assert.equal(sh("git", ["rev-list", "--count", "HEAD"]).stdout.trim(), "1");
  });

  test("pnpm dev names the missing env vars, then serves the app once they're set", async () => {
    const port = 3900 + Math.floor(Math.random() * 90);
    const get = async () => {
      for (let i = 0; i < 60; i++) {
        try {
          const res = await fetch(`http://localhost:${port}/`);
          return { status: res.status, body: await res.text() };
        } catch {
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
      throw new Error("the dev server didn't start");
    };
    const dev = spawn("pnpm", ["dev", "--port", String(port)], {
      cwd: app,
      detached: process.platform !== "win32",
      shell: process.platform === "win32",
    });
    try {
      assert.match((await get()).body, /Missing or invalid environment variables: NEXT_PUBLIC_APP_URL/);
      writeFileSync(
        join(app, ".env.local"),
        `NEXT_PUBLIC_APP_URL=http://localhost:${port}\nNEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=sb_publishable_test\n`,
      );
      await new Promise((r) => setTimeout(r, 3000));
      assert.equal((await get()).status, 200);
    } finally {
      if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(dev.pid), "/T", "/F"]);
      else process.kill(-dev.pid, "SIGTERM");
      rmSync(join(app, ".env.local"), { force: true });
    }
  });

  test("update: a fresh project is already up to date", () => {
    const res = spawnSync(process.execPath, [CLI, "update", "--yes"], { cwd: app, encoding: "utf8" });
    assert.equal(res.status, 0, res.stdout + res.stderr);
    assert.match(res.stdout + res.stderr, /Already up to date/);
  });
});
