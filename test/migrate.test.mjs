// Projects made with Specpilot (up to 0.5.0) keep working with Loxper: `update` moves .specpilot/ to .loxper/,
// every other command recognises them and either works in place or names the exact command to run.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { sha256 } from "../dist/packs.js";
import { GLYPHS, titleLines } from "../dist/ui.js";
import { BRAND } from "../dist/brand.js";

const CLI = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const VERSION = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
const ENV = {
  ...process.env,
  LOXPER_SKIP_UPDATE_CHECK: "1",
  // Never the real VS Code.
  LOXPER_VSCODE: "none",
  GIT_AUTHOR_NAME: "Loxper test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Loxper test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};
const cli = (args, cwd) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env: ENV });
const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: ENV });
const out = (res) => res.stdout + res.stderr;
const read = (dir, rel) => readFileSync(join(dir, rel), "utf8");
const json = (dir, rel) => JSON.parse(read(dir, rel));

const OLD_GUIDE = "docs/agents/specpilot/README.md";
const NEW_GUIDE = "docs/agents/loxper/README.md";
const OLD_GUIDE_TEXT = "# Specpilot in this project\n\nRun npx create-specpilot@latest update.\n";

/**
 * A project as Specpilot 0.5.0 left it: .specpilot/manifest.json with the `specpilot` key, the guide at its old
 * path with its old text, the old .gitignore header, committed.
 */
function legacyProject({ guide = "untouched" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "loxper-migrate-"));
  const made = cli([".", "--no-template", "--extensions", "none", "--yes"], dir);
  assert.equal(made.status, 0, out(made));
  renameSync(join(dir, ".loxper"), join(dir, ".specpilot"));
  const file = join(dir, ".specpilot/manifest.json");
  const { loxper: _v, files, ...rest } = JSON.parse(readFileSync(file, "utf8"));
  delete files[NEW_GUIDE];
  rmSync(join(dir, "docs/agents/loxper"), { recursive: true });
  mkdirSync(join(dir, "docs/agents/specpilot"), { recursive: true });
  writeFileSync(join(dir, OLD_GUIDE), guide === "edited" ? OLD_GUIDE_TEXT + "My own note.\n" : OLD_GUIDE_TEXT);
  if (guide === "deleted") rmSync(join(dir, OLD_GUIDE));
  files[OLD_GUIDE] = sha256(OLD_GUIDE_TEXT);
  writeFileSync(file, JSON.stringify({ specpilot: "0.5.0", ...rest, files }, null, 2) + "\n");
  writeFileSync(join(dir, ".gitignore"), read(dir, ".gitignore").replace("# Loxper", "# Specpilot"));
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "as Specpilot left it");
  return dir;
}

test("update moves a Specpilot project to .loxper/, with the version under `loxper`", () => {
  const dir = legacyProject();
  const res = cli(["update", "--yes"], dir);
  assert.equal(res.status, 0, out(res));
  assert.match(out(res), /\.specpilot\/ → \.loxper\//);
  assert.equal(existsSync(join(dir, ".specpilot")), false, ".specpilot/ is gone");
  const manifest = json(dir, ".loxper/manifest.json");
  assert.equal(manifest.loxper, VERSION);
  assert.equal("specpilot" in manifest, false, "no old key");
  assert.equal(Object.keys(manifest)[0], "loxper");
  // The untouched guide is replaced at its new path, and its old folder is gone.
  assert.ok(existsSync(join(dir, NEW_GUIDE)));
  assert.equal(existsSync(join(dir, "docs/agents/specpilot")), false);
  assert.ok(manifest.files[NEW_GUIDE] && !manifest.files[OLD_GUIDE]);
  assert.match(out(res), /git add -A && git commit/, "the folder move needs git add -A, not commit -am");

  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "Update Loxper");
  const again = cli(["update", "--yes"], dir);
  assert.equal(again.status, 0, out(again));
  assert.match(out(again), /Already up to date/);
});

test("a dry run of the move writes nothing", () => {
  const dir = legacyProject();
  const res = cli(["update", "--dry-run"], dir);
  assert.equal(res.status, 0, out(res));
  assert.match(out(res), /Dry run/);
  assert.ok(existsSync(join(dir, ".specpilot/manifest.json")));
  assert.equal(existsSync(join(dir, ".loxper")), false);
  assert.equal(git(dir, "status", "--porcelain").stdout.trim(), "");
});

test("an edited guide moves with its edits, and the new version waits in .loxper/incoming/", () => {
  const dir = legacyProject({ guide: "edited" });
  const res = cli(["update", "--yes"], dir);
  assert.equal(res.status, 0, out(res));
  assert.match(read(dir, NEW_GUIDE), /My own note/);
  assert.ok(existsSync(join(dir, ".loxper/incoming", NEW_GUIDE)));
  assert.equal(existsSync(join(dir, OLD_GUIDE)), false);
  assert.ok(json(dir, ".loxper/manifest.json").files[NEW_GUIDE]);
});

test("a guide the owner deleted stays deleted", () => {
  const dir = legacyProject({ guide: "deleted" });
  assert.equal(cli(["update", "--yes"], dir).status, 0);
  assert.equal(existsSync(join(dir, NEW_GUIDE)), false);
});

test("files waiting in .specpilot/incoming/ stop the move until merged, or --force drops them", () => {
  const dir = legacyProject();
  mkdirSync(join(dir, ".specpilot/incoming/.claude"), { recursive: true });
  writeFileSync(join(dir, ".specpilot/incoming/.claude/x.md"), "not merged yet\n");
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "pending");
  const stopped = cli(["update", "--yes"], dir);
  assert.equal(stopped.status, 1);
  assert.match(out(stopped), /haven't merged/);
  assert.ok(existsSync(join(dir, ".specpilot/manifest.json")), "nothing moved");

  const forced = cli(["update", "--yes", "--force"], dir);
  assert.equal(forced.status, 0, out(forced));
  assert.equal(existsSync(join(dir, ".loxper/incoming/.claude/x.md")), false);
});

test("a leftover .specpilot/setup/ goes, and .prettierignore's two old lines get the new names", () => {
  const dir = legacyProject();
  mkdirSync(join(dir, ".specpilot/setup/app"), { recursive: true });
  writeFileSync(join(dir, ".specpilot/setup/app/x"), "x");
  const prettier = "# keep\nnode_modules\n.specpilot\ndocs/agents/specpilot\n  .specpilot-not-this\n";
  writeFileSync(join(dir, ".prettierignore"), prettier);
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "setup leftover");
  assert.equal(cli(["update", "--yes"], dir).status, 0);
  assert.equal(existsSync(join(dir, ".loxper/setup")), false);
  assert.equal(read(dir, ".prettierignore"), "# keep\nnode_modules\n.loxper\ndocs/agents/loxper\n  .specpilot-not-this\n");

  const plain = legacyProject();
  writeFileSync(join(plain, ".prettierignore"), "node_modules\n");
  git(plain, "add", "-A");
  git(plain, "commit", "-qm", "own prettierignore");
  assert.equal(cli(["update", "--yes"], plain).status, 0);
  assert.equal(read(plain, ".prettierignore"), "node_modules\n", "a file without the old lines is untouched");
});

test("update --agents changes the limit in place, without moving the folder", () => {
  const dir = legacyProject();
  const res = cli(["update", "--agents", "4", "--yes"], dir);
  assert.equal(res.status, 0, out(res));
  const manifest = json(dir, ".specpilot/manifest.json");
  assert.equal(manifest.agents, 4);
  assert.equal(manifest.specpilot, "0.5.0", "the old key stays: its agents still read this file");
  assert.equal(existsSync(join(dir, ".loxper")), false);
});

test("setup and update --no-template name the old version's command, and create nothing", () => {
  const dir = legacyProject();
  const setup = cli(["setup", "--yes"], dir);
  assert.equal(setup.status, 1);
  assert.match(out(setup), /npx(\.cmd)? --yes create-specpilot@0\.5\.0 setup --yes/);
  const drop = cli(["update", "--no-template", "--yes"], dir);
  assert.equal(drop.status, 1);
  assert.match(out(drop), /create-specpilot@0\.5\.0 update --no-template/);
  assert.equal(existsSync(join(dir, ".loxper")), false);
});

test("adding to a Specpilot project is refused with the update command, never 'setup didn't finish'", () => {
  const dir = legacyProject();
  const res = cli([".", "--yes"], dir);
  assert.equal(res.status, 1);
  assert.match(out(res), /Specpilot project \(Loxper's earlier name\)/);
  assert.doesNotMatch(out(res), /didn't finish/);
});

test("remove takes a Specpilot project's folder and its .gitignore block out too", () => {
  const dir = legacyProject();
  const res = cli(["remove", "--yes"], dir);
  assert.equal(res.status, 0, out(res));
  assert.equal(existsSync(join(dir, ".specpilot")), false);
  assert.doesNotMatch(read(dir, ".gitignore"), /# Specpilot/);
});

test("a project with both folders uses .loxper/ and warns about the other", () => {
  const dir = legacyProject();
  assert.equal(cli(["update", "--yes"], dir).status, 0);
  mkdirSync(join(dir, ".specpilot"));
  writeFileSync(join(dir, ".specpilot/manifest.json"), JSON.stringify({ specpilot: "0.5.0", type: null, stack: null, createdAt: "x", projectOwned: [], files: {} }));
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "both");
  const res = cli(["update", "--yes"], dir);
  assert.equal(res.status, 0, out(res));
  assert.match(out(res), /both \.loxper\/ and \.specpilot\//);
  assert.equal(json(dir, ".loxper/manifest.json").loxper, VERSION);
});

test("the pixel title has every letter of the name", () => {
  for (const ch of BRAND.toUpperCase()) {
    assert.ok(GLYPHS[ch], `a glyph for ${ch}`);
    assert.equal(GLYPHS[ch].length, 5, `${ch} has five rows`);
  }
  assert.equal(titleLines().length, 5);
});

test("no file in src/ or packs/ names Specpilot outside the places that handle old projects", () => {
  const allowed = new Set([
    "src/brand.ts", // LEGACY: the old names, in one place
    "src/packs.ts", // reads .specpilot/manifest.json and the `specpilot` key
    "src/update.ts", // moves .specpilot/ and its .prettierignore lines
    "src/index.ts", // names the old files a migrated project may still hold
    "src/remove.ts", // removes .specpilot/ and the "# Specpilot" .gitignore block too
    "src/version.ts", // still honours SPECPILOT_SKIP_UPDATE_CHECK
    "packs/core/files/.claude/commands/plan-project.md", // "Starter app from Specpilot": the commit older projects have
    "packs/web-app/files/.claude/skills/project-setup/references/prettierignore", // keeps ignoring .specpilot/ until a project moves over
    "packs/web-app/scaffold/README.md", // the GitHub address, until the repository is renamed
  ]);
  const hits = [];
  const walk = (rel) => {
    for (const e of readdirSync(join(ROOT, rel), { withFileTypes: true })) {
      const path = `${rel}/${e.name}`;
      if (e.isDirectory()) walk(path);
      else if (!allowed.has(path) && /\.(ts|md|mjs|js|json|txt|html|css)$|prettierignore$/.test(e.name) && /specpilot/i.test(readFileSync(join(ROOT, path), "utf8"))) {
        hits.push(path);
      }
    }
  };
  walk("src");
  walk("packs");
  assert.deepEqual(hits, []);
});
