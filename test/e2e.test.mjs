// The whole path a user takes: create a real project, check what's in it, run it, update it.
// Slow (about a minute) and needs the network, so it runs only with LOXPER_E2E=1:
//   pnpm test:e2e
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";

// No check for a newer version on npm: the run must not depend on it.
process.env.LOXPER_SKIP_UPDATE_CHECK = "1";
// Never the real VS Code.
process.env.LOXPER_VSCODE = "none";
const CLI = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const skip = !process.env.LOXPER_E2E && "set LOXPER_E2E=1 to run (pnpm test:e2e)";

describe("a new web app project", { skip }, () => {
  let root, app, output;
  const read = (rel) => readFileSync(join(app, rel), "utf8");
  const sh = (cmd, args) => spawnSync(cmd, args, { cwd: app, encoding: "utf8", shell: process.platform === "win32" });

  let created;
  before(() => {
    root = mkdtempSync(join(tmpdir(), "loxper-e2e-"));
    const res = spawnSync(
      process.execPath,
      [CLI, "e2e-app", "--type", "web-app", "--stack", "nextjs-supabase", "--extensions", "none", "--yes"],
      { cwd: root, encoding: "utf8", timeout: 600_000 },
    );
    created = res.stdout + res.stderr;
    assert.equal(res.status, 0, created);
    app = join(root, "e2e-app");
  });
  after(() => rmSync(root, { recursive: true, force: true }));

  test("creating it installs the workflow, the skills and the Next.js MCP, but no app before the plan", () => {
    assert.doesNotMatch(created, /failed|✗|▲/);
    for (const rel of ["package.json", "src", "node_modules"]) assert.ok(!existsSync(join(app, rel)), `${rel} shouldn't exist yet`);
    for (const rel of [".claude/skills/supabase/SKILL.md", ".claude/commands/plan-project.md", ".loxper/manifest.json"]) {
      assert.ok(existsSync(join(app, rel)), `${rel} is missing`);
    }
    const mcp = JSON.parse(read(".mcp.json")).mcpServers["next-devtools"];
    assert.ok(mcp.args.some((a) => /^next-devtools-mcp@\d/.test(a)), "the Next.js MCP is pinned");
    assert.match(read("docs/constitution/Tech.md"), /\{\{next\}\}/, "versions are filled in at setup");
    assert.equal(sh("git", ["rev-list", "--count", "HEAD"]).stdout.trim(), "1");
  });

  test("setup builds the starter app: every step and every check passes, with no warnings", () => {
    // What /plan-project commits before it runs setup: the approved plan.
    writeFileSync(join(app, "docs/plan/PLAN.md"), "# Plan: e2e-app\n\n**Status:** 🔵 Approved\n");
    for (const args of [["add", "-A"], ["commit", "-qm", "Plan approved"]]) assert.equal(sh("git", args).status, 0);
    const res = spawnSync(process.execPath, [CLI, "setup", "--yes"], { cwd: app, encoding: "utf8", timeout: 600_000 });
    output = res.stdout + res.stderr;
    assert.equal(res.status, 0, output);
    assert.match(output, /lint ✓ · typecheck ✓ · format ✓ · build ✓/);
    assert.doesNotMatch(output, /failed|✗|▲/);
    assert.ok(!existsSync(join(app, ".loxper/setup")), "the staging folder is gone");
    const again = spawnSync(process.execPath, [CLI, "setup", "--yes"], { cwd: app, encoding: "utf8" });
    assert.equal(again.status, 1);
    assert.match(again.stdout + again.stderr, /already set up/);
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
      ".loxper/manifest.json",
      ".mcp.json",
    ]) {
      assert.ok(existsSync(join(app, rel)), `${rel} is missing`);
    }
    assert.ok(!existsSync(join(app, "src/app/globals.css")), "globals.css should live in src/styles/");
    assert.match(read("AGENTS.md"), /^# Spec-driven workflow \(Loxper\)/);
    assert.match(read("AGENTS.md"), /BEGIN:nextjs-agent-rules/);
    assert.match(read("CLAUDE.md"), /^# Project guidance/, "the starter's CLAUDE.md doesn't replace ours");
    assert.match(read(".gitignore"), /node_modules/);
    assert.match(read(".gitignore"), /\.claude\/worktrees\//);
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

  test("it's a clean git repository on main: the workflow, the plan, then the starter app", () => {
    assert.equal(sh("git", ["status", "--porcelain"]).stdout.trim(), "");
    assert.equal(sh("git", ["rev-parse", "--abbrev-ref", "HEAD"]).stdout.trim(), "main");
    assert.deepEqual(sh("git", ["log", "--format=%s"]).stdout.trim().split("\n"), [
      "Starter app from Loxper",
      "Plan approved",
      "Initial commit from Loxper",
    ]);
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

  test("remove: the workflow goes, the app and Next.js's own AGENTS.md block stay", () => {
    const res = spawnSync(process.execPath, [CLI, "remove", "--yes"], { cwd: app, encoding: "utf8" });
    assert.equal(res.status, 0, res.stdout + res.stderr);
    for (const rel of [".claude/commands/plan-project.md", ".claude/agents/implementer.md", ".loxper", "CLAUDE.md"]) {
      assert.ok(!existsSync(join(app, rel)), `${rel} should be gone`);
    }
    for (const rel of ["src/proxy.ts", "src/lib/supabase/server.ts", "package.json", ".claude/skills/supabase/SKILL.md"]) {
      assert.ok(existsSync(join(app, rel)), `${rel} should stay`);
    }
    const agents = read("AGENTS.md");
    assert.match(agents, /BEGIN:nextjs-agent-rules/);
    assert.doesNotMatch(agents, /Spec-driven workflow/);
  });
});

describe("dropping the template when the idea doesn't fit it", { skip }, () => {
  let root, app;
  const read = (rel) => readFileSync(join(app, rel), "utf8");
  before(() => {
    root = mkdtempSync(join(tmpdir(), "loxper-e2e-drop-"));
    const res = spawnSync(process.execPath, [CLI, "drop-app", "--type", "web-app", "--extensions", "none", "--yes"], { cwd: root, encoding: "utf8", timeout: 600_000 });
    assert.equal(res.status, 0, res.stdout + res.stderr);
    app = join(root, "drop-app");
  });
  after(() => rmSync(root, { recursive: true, force: true }));

  test("update --no-template turns it into a project without a template, and update then finds nothing to do", () => {
    const res = spawnSync(process.execPath, [CLI, "update", "--no-template", "--yes"], { cwd: app, encoding: "utf8" });
    assert.equal(res.status, 0, res.stdout + res.stderr);
    const manifest = JSON.parse(read(".loxper/manifest.json"));
    assert.equal(manifest.type, null);
    assert.match(read("CLAUDE.md"), /without a template/);
    assert.doesNotMatch(read("docs/constitution/Tech.md"), /\| Decided \|/);
    for (const rel of [".claude/rules/server.md", ".claude/skills/supabase", ".claude/skills/project-setup", ".mcp.json", "skills-lock.json"]) {
      assert.ok(!existsSync(join(app, rel)), `${rel} should be gone`);
    }
    for (const rel of [".claude/commands/plan-project.md", ".claude/rules/general/code-writing.md"]) assert.ok(existsSync(join(app, rel)), rel);
    const update = spawnSync(process.execPath, [CLI, "update", "--yes", "--force"], { cwd: app, encoding: "utf8" });
    assert.match(update.stdout + update.stderr, /Already up to date/);
  });
});

describe("adding Loxper to an existing Next.js app", { skip }, () => {
  let root, app;
  const sh = (cmd, args) => spawnSync(cmd, args, { cwd: app, encoding: "utf8", timeout: 600_000, shell: process.platform === "win32" });
  const read = (rel) => readFileSync(join(app, rel), "utf8");

  before(() => {
    root = mkdtempSync(join(tmpdir(), "loxper-e2e-existing-"));
    app = join(root, "existing-app");
    const nextVersion = JSON.parse(readFileSync(fileURLToPath(new URL("../packs/web-app/pack.json", import.meta.url)), "utf8")).versions["create-next-app"];
    const res = spawnSync(
      "pnpm",
      ["dlx", `create-next-app@${nextVersion}`, app, "--ts", "--tailwind", "--eslint", "--app", "--use-pnpm", "--disable-git", "--no-agent-feedback", "--yes"],
      { cwd: root, encoding: "utf8", timeout: 600_000, env: { ...process.env, CI: "1" }, shell: process.platform === "win32" },
    );
    assert.equal(res.status, 0, res.stdout + res.stderr);
    for (const args of [["init", "-q", "-b", "main"], ["add", "-A"], ["commit", "-qm", "existing app"]]) sh("git", args);
  });
  after(() => rmSync(root, { recursive: true, force: true }));

  test("adding the template's rules and skills keeps every app file, pre-fills nothing, and commits nothing", () => {
    const res = spawnSync(process.execPath, [CLI, ".", "--type", "web-app", "--extensions", "none", "--yes"], { cwd: app, encoding: "utf8", timeout: 600_000 });
    assert.equal(res.status, 0, res.stdout + res.stderr);
    assert.match(res.stdout + res.stderr, /\/adopt-project/);
    const changed = sh("git", ["diff", "--name-only"]).stdout.trim().split("\n").filter(Boolean);
    assert.deepEqual(changed.filter((f) => ![".gitignore", "AGENTS.md"].includes(f)), [], `app files changed: ${changed}`);
    assert.equal(sh("git", ["rev-list", "--count", "HEAD"]).stdout.trim(), "1");
    for (const rel of [".claude/commands/adopt-project.md", ".loxper/manifest.json", "CLAUDE.md"]) assert.ok(existsSync(join(app, rel)), rel);
    const tech = read("docs/constitution/Tech.md");
    assert.doesNotMatch(tech, /Supabase|Found in code|\| Decided \|/);
  });

  test("running it again is refused, and update finds nothing to do", () => {
    const again = spawnSync(process.execPath, [CLI, ".", "--yes"], { cwd: app, encoding: "utf8" });
    assert.equal(again.status, 1);
    assert.match(again.stdout + again.stderr, /already a Loxper project/);
    const update = spawnSync(process.execPath, [CLI, "update", "--yes", "--force"], { cwd: app, encoding: "utf8" });
    assert.match(update.stdout + update.stderr, /Already up to date/);
  });
});
