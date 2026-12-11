import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const GIT_ENV = {
  ...process.env,
  SPECPILOT_SKIP_UPDATE_CHECK: "1",
  GIT_AUTHOR_NAME: "Specpilot test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Specpilot test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};
const cli = (args, cwd = tmpdir()) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env: GIT_ENV });
const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: GIT_ENV });
const out = (res) => res.stdout + res.stderr;
const byIdOf = (q) => Object.fromEntries(q.questions.map((x) => [x.id, x]));
const scratch = () => mkdtempSync(join(tmpdir(), "specpilot-test-"));

/** A small existing project that isn't JavaScript, committed in its own repository. */
function rustProject() {
  const dir = join(scratch(), "rusty");
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "Cargo.toml"), '[package]\nname = "rusty"\nversion = "0.1.0"\n');
  writeFileSync(join(dir, "src/main.rs"), 'fn main() { println!("hi"); }\n');
  git(dir, "init", "-q", "-b", "main");
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "existing project");
  return dir;
}

test("--help and --version", () => {
  assert.equal(cli(["--help"]).status, 0);
  assert.match(cli(["--version"]).stdout, /^\d+\.\d+\.\d+/);
});

test("--questions asks the language and the folder first, then the template, with web app as the only available type", () => {
  const res = cli(["--questions"]);
  assert.equal(res.status, 0);
  const q = JSON.parse(res.stdout);
  assert.deepEqual(q.questions.map((x) => x.id), ["language", "directory", "template", "type", "stack", "extensions", "agents"]);
  assert.deepEqual(byIdOf(q).language.options.map((o) => o.value), ["en", "sr"]);
  const byId = Object.fromEntries(q.questions.map((x) => [x.id, x]));
  assert.deepEqual(byId.template.options.map((o) => o.value), ["template", "none"]);
  assert.deepEqual(
    byId.type.options.map((o) => [o.value, o.disabled]),
    [["web-app", false], ["mobile-app", true], ["website", true]],
  );
  assert.deepEqual(byId.stack.options.map((o) => o.value), ["nextjs-supabase"]);
  assert.ok(byId.extensions.options.length > 0);
  assert.ok(q.existingProject.some((s) => /--no-template/.test(s)));
});

test("refuses what it can't build, before touching anything", () => {
  const dir = scratch();
  const cases = [
    [["app", "--type", "mobile-app", "--yes"], /coming soon/],
    [["app", "--type", "nope", "--yes"], /Unknown type/],
    [["app", "--stack", "nope", "--yes"], /Unknown stack/],
    [["app", "--no-template", "--type", "web-app", "--yes"], /not both/],
    [["app", "--language", "fr", "--yes"], /Unknown language/],
    [["--yes"], /first argument/],
    [["My App", "--yes"], /lowercase/],
  ];
  for (const [args, message] of cases) {
    const res = cli(args, dir);
    assert.equal(res.status, 1, args.join(" "));
    assert.match(out(res), message);
  }
  assert.equal(existsSync(join(dir, "app")), false);
});

test("a new project without a template: the core workflow, a first commit, nothing else", () => {
  const dir = scratch();
  const res = cli(["my-tool", "--no-template", "--extensions", "none", "--yes"], dir);
  assert.equal(res.status, 0, out(res));
  const project = join(dir, "my-tool");
  for (const rel of ["AGENTS.md", "CLAUDE.md", ".claude/commands/plan-project.md", "docs/constitution/Tech.md", ".vscode/extensions.json"]) {
    assert.ok(existsSync(join(project, rel)), rel);
  }
  // The general rules and the proof ladder, but no app, no stack and no template rules.
  for (const rel of [".claude/rules/general/code-writing.md", ".claude/rules/general/folder-structure.md", ".claude/skills/proof-ladder/SKILL.md"]) {
    assert.ok(existsSync(join(project, rel)), rel);
  }
  for (const rel of ["package.json", "src", ".claude/rules/general/typescript-react.md", ".claude/rules/server.md"]) {
    assert.equal(existsSync(join(project, rel)), false, rel);
  }
  assert.match(readFileSync(join(project, "CLAUDE.md"), "utf8"), /without a template/);
  const manifest = JSON.parse(readFileSync(join(project, ".specpilot/manifest.json"), "utf8"));
  assert.equal(manifest.type, null);
  assert.equal(manifest.stack, null);
  assert.equal(git(project, "rev-list", "--count", "HEAD").stdout.trim(), "1");
  assert.equal(git(project, "status", "--porcelain").stdout.trim(), "");

  const update = cli(["update", "--yes"], project);
  assert.equal(update.status, 0, out(update));
  assert.match(out(update), /Already up to date/);
});

test("an existing project in any language: adds the workflow, touches no code, commits nothing", () => {
  const dir = rustProject();
  const res = cli([".", "--extensions", "none", "--yes"], dir);
  assert.equal(res.status, 0, out(res));
  assert.match(out(res), /\/adopt-project/);
  assert.equal(git(dir, "diff", "--name-only").stdout.trim(), "", "no tracked file changed");
  assert.equal(git(dir, "rev-list", "--count", "HEAD").stdout.trim(), "1");
  assert.ok(existsSync(join(dir, ".claude/commands/adopt-project.md")));
  // Tech.md is the blank core template: nothing pre-filled, nothing decided.
  const tech = readFileSync(join(dir, "docs/constitution/Tech.md"), "utf8");
  assert.match(tech, /\| Framework \| TBD \|/);
  assert.doesNotMatch(tech, /Found in code|\| Decided \|/);
  assert.equal(JSON.parse(readFileSync(join(dir, ".specpilot/manifest.json"), "utf8")).type, null);

  const again = cli([".", "--yes"], dir);
  assert.equal(again.status, 1);
  assert.match(out(again), /already a Specpilot project/);
});

test("an existing project: refuses the Next.js template without Next.js, uncommitted changes and no git", () => {
  const dir = rustProject();
  const template = cli([".", "--type", "web-app", "--yes"], dir);
  assert.equal(template.status, 1);
  assert.match(out(template), /doesn't look like a Next\.js app/);

  writeFileSync(join(dir, "src/main.rs"), 'fn main() { println!("changed"); }\n');
  const dirty = cli([".", "--yes"], dir);
  assert.equal(dirty.status, 1);
  assert.match(out(dirty), /uncommitted changes/);

  const plain = scratch();
  writeFileSync(join(plain, "notes.txt"), "x");
  const noGit = cli([".", "--yes"], plain);
  assert.equal(noGit.status, 1);
  assert.match(out(noGit), /isn't in a git repository/);
  assert.equal(existsSync(join(dir, ".specpilot")) || existsSync(join(plain, ".specpilot")), false);
});

test("builds in the current folder when it's empty, and Serbian adds the language rule", () => {
  const dir = scratch();
  const res = cli([".", "--no-template", "--language", "sr", "--extensions", "none", "--yes"], dir);
  assert.equal(res.status, 0, out(res));
  assert.ok(existsSync(join(dir, "AGENTS.md")), "built in the folder itself, not a subfolder");
  assert.doesNotMatch(out(res), /cd \S+ && claude/, "no cd: the project is the current folder");
  assert.match(out(res), /claude "\/plan-project"/);
  assert.match(readFileSync(join(dir, ".claude/rules/language.md"), "utf8"), /ekavian/);
  const manifest = JSON.parse(readFileSync(join(dir, ".specpilot/manifest.json"), "utf8"));
  assert.equal(manifest.language, "sr");
  assert.ok(manifest.files[".claude/rules/language.md"], "the language rule is tracked, so update keeps it current");

  const update = cli(["update", "--yes"], dir);
  assert.equal(update.status, 0, out(update));
  assert.match(out(update), /Already up to date/);

  const english = scratch();
  assert.equal(cli([".", "--no-template", "--extensions", "none", "--yes"], english).status, 0);
  assert.equal(existsSync(join(english, ".claude/rules/language.md")), false);
});

test("remove: takes out only the files nobody changed, keeps the rest, and refuses with uncommitted changes", () => {
  const dir = scratch();
  assert.equal(cli([".", "--no-template", "--extensions", "none", "--yes"], dir).status, 0);
  writeFileSync(join(dir, "main.py"), "print('my code')\n");
  appendFileSync(join(dir, "CLAUDE.md"), "\nMy own note.\n");

  const dirty = cli(["remove", "--yes"], dir);
  assert.equal(dirty.status, 1);
  assert.match(out(dirty), /uncommitted changes/);
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "my work");

  const dry = cli(["remove", "--dry-run"], dir);
  assert.equal(dry.status, 0, out(dry));
  assert.ok(existsSync(join(dir, "AGENTS.md")), "a dry run changes nothing");

  const res = cli(["remove", "--yes"], dir);
  assert.equal(res.status, 0, out(res));
  for (const rel of ["AGENTS.md", ".claude/agents", ".claude/commands", ".specpilot", "docs/agents"]) {
    assert.equal(existsSync(join(dir, rel)), false, `${rel} should be gone`);
  }
  assert.match(readFileSync(join(dir, "CLAUDE.md"), "utf8"), /My own note/, "an edited file stays");
  assert.ok(existsSync(join(dir, "main.py")), "the code stays");
  assert.doesNotMatch(readFileSync(join(dir, ".gitignore"), "utf8"), /# Specpilot/);
});

test("update refuses to go back to an older version, and a half-finished setup is recognized", () => {
  const dir = scratch();
  assert.equal(cli([".", "--no-template", "--extensions", "none", "--yes"], dir).status, 0);
  const file = join(dir, ".specpilot/manifest.json");
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), specpilot: "99.0.0" }));
  const update = cli(["update", "--yes", "--force"], dir);
  assert.equal(update.status, 1);
  assert.match(out(update), /newer than the one running/);

  const half = scratch();
  mkdirSync(join(half, ".claude/commands"), { recursive: true });
  writeFileSync(join(half, ".claude/commands/plan-project.md"), "x");
  const again = cli([".", "--yes"], half);
  assert.equal(again.status, 1);
  assert.match(out(again), /setup didn't finish here/);
});

test("setup builds a template's starter app only where it belongs: refuses no project, no template, and an app that exists", () => {
  const empty = scratch();
  const none = cli(["setup", "--yes"], empty);
  assert.equal(none.status, 1);
  assert.match(out(none), /isn't a Specpilot project/);

  const plain = scratch();
  assert.equal(cli([".", "--no-template", "--extensions", "none", "--yes"], plain).status, 0);
  const noTemplate = cli(["setup", "--yes"], plain);
  assert.equal(noTemplate.status, 1);
  assert.match(out(noTemplate), /no template/);

  // A template project whose app already exists (as before setup moved after the plan).
  const file = join(plain, ".specpilot/manifest.json");
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), type: "web-app", stack: "nextjs-supabase" }));
  writeFileSync(join(plain, "package.json"), "{}");
  const built = cli(["setup", "--yes"], plain);
  assert.equal(built.status, 1);
  assert.match(out(built), /already set up/);
});

test("the agent limit: 10 by default, chosen with --agents, changed with update --agents, refused when out of range", () => {
  const dir = scratch();
  assert.equal(cli([".", "--no-template", "--extensions", "none", "--yes"], dir).status, 0);
  const manifest = () => JSON.parse(readFileSync(join(dir, ".specpilot/manifest.json"), "utf8"));
  assert.equal(manifest().agents, 10);
  const high = cli(["update", "--agents", "high", "--yes"], dir);
  assert.equal(high.status, 0, out(high));
  assert.equal(manifest().agents, 20);
  assert.equal(cli(["update", "--agents", "7", "--yes", "--force"], dir).status, 0);
  assert.equal(manifest().agents, 7);
  const bad = cli(["update", "--agents", "500", "--yes"], dir);
  assert.equal(bad.status, 1);
  assert.match(out(bad), /a number from 1 to 50/);
});

test("Windows: arguments for cmd.exe are quoted, so messages and paths with spaces stay whole", async () => {
  const { quoteForCmd } = await import("../dist/run.js");
  assert.equal(quoteForCmd("create-next-app@16.5.1"), "create-next-app@16.5.1");
  assert.equal(quoteForCmd("Initial commit from Specpilot"), '"Initial commit from Specpilot"');
  assert.equal(quoteForCmd("C:\\Users\\Ana Petrović\\my-app"), '"C:\\Users\\Ana Petrović\\my-app"');
  assert.equal(quoteForCmd('say "hi"'), '"say ""hi"""');
});

test("without git: stops before any question or file, says how to get it; --no-git still works", () => {
  const dir = scratch();
  // Only Node on PATH: no git.
  const env = { ...GIT_ENV, PATH: dirname(process.execPath), Path: dirname(process.execPath) };
  const run = (args) => spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: "utf8", env });
  const stopped = run(["app", "--no-template", "--extensions", "none", "--yes"]);
  assert.equal(stopped.status, 1);
  assert.match(out(stopped), /git isn't installed/);
  assert.equal(existsSync(join(dir, "app")), false);
  const noGit = run(["app", "--no-template", "--no-git", "--extensions", "none", "--yes"]);
  assert.equal(noGit.status, 0, out(noGit));
  assert.ok(existsSync(join(dir, "app/AGENTS.md")));
});
