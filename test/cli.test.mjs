import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const GIT_ENV = {
  ...process.env,
  LOXPER_SKIP_UPDATE_CHECK: "1",
  // Never the real VS Code: a test that needs one names a fake.
  LOXPER_VSCODE: "none",
  GIT_AUTHOR_NAME: "Loxper test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Loxper test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};
const cli = (args, cwd = tmpdir()) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env: GIT_ENV });
const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: GIT_ENV });
const out = (res) => res.stdout + res.stderr;
const byIdOf = (q) => Object.fromEntries(q.questions.map((x) => [x.id, x]));
const scratch = () => mkdtempSync(join(tmpdir(), "loxper-test-"));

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

test("--questions: language, folder, extensions, agents; the template is an advanced choice, never a question", () => {
  const res = cli(["--questions"]);
  assert.equal(res.status, 0);
  const q = JSON.parse(res.stdout);
  assert.deepEqual(q.questions.map((x) => x.id), ["language", "directory", "extensions", "agents"]);
  const byId = byIdOf(q);
  assert.deepEqual(byId.language.options.map((o) => o.value), ["en", "sr"]);
  assert.ok(byId.extensions.options.length > 0);
  assert.deepEqual(
    q.advanced.options.map((o) => [o.value, o.disabled]),
    [["web-app", false], ["website", false], ["mobile-app", true]],
  );
  assert.ok(q.instructions.some((s) => /Don't ask about a template/.test(s)));
  assert.ok(q.existingProject.some((s) => /Don't ask about a template/.test(s)));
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
  ];
  for (const [args, message] of cases) {
    const res = cli(args, dir);
    assert.equal(res.status, 1, args.join(" "));
    assert.match(out(res), message);
  }
  assert.equal(existsSync(join(dir, "app")), false);
});

test("a new project starts without a template: the core workflow, a first commit, nothing else", () => {
  const dir = scratch();
  const res = cli(["my-tool", "--extensions", "none", "--yes"], dir);
  assert.equal(res.status, 0, out(res));
  const project = join(dir, "my-tool");
  for (const rel of ["AGENTS.md", "CLAUDE.md", ".claude/commands/plan-project.md", "docs/constitution/Tech.md", ".vscode/extensions.json", ".vscode/settings.json"]) {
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
  const manifest = JSON.parse(readFileSync(join(project, ".loxper/manifest.json"), "utf8"));
  assert.equal(manifest.type, null);
  assert.equal(manifest.stack, null);
  assert.equal(manifest.extensions, false, "the owner said no to extensions");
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
  assert.equal(JSON.parse(readFileSync(join(dir, ".loxper/manifest.json"), "utf8")).type, null);

  const again = cli([".", "--yes"], dir);
  assert.equal(again.status, 1);
  assert.match(out(again), /already a Loxper project/);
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
  assert.equal(existsSync(join(dir, ".loxper")) || existsSync(join(plain, ".loxper")), false);
});

test("builds in the current folder when it's empty, and Serbian adds the language rule", () => {
  const dir = scratch();
  const res = cli([".", "--no-template", "--language", "sr", "--extensions", "none", "--yes"], dir);
  assert.equal(res.status, 0, out(res));
  assert.ok(existsSync(join(dir, "AGENTS.md")), "built in the folder itself, not a subfolder");
  assert.doesNotMatch(out(res), /cd \S+ && claude/, "no cd: the project is the current folder");
  assert.match(out(res), /claude "\/plan-project"/);
  assert.match(readFileSync(join(dir, ".claude/rules/language.md"), "utf8"), /ekavian/);
  const manifest = JSON.parse(readFileSync(join(dir, ".loxper/manifest.json"), "utf8"));
  assert.equal(manifest.language, "sr");
  assert.ok(manifest.files[".claude/rules/language.md"], "the language rule is tracked, so update keeps it current");

  const update = cli(["update", "--yes"], dir);
  assert.equal(update.status, 0, out(update));
  assert.match(out(update), /Sve je već aktuelno/);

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
  for (const rel of ["AGENTS.md", ".claude/agents", ".claude/commands", ".loxper", "docs/agents"]) {
    assert.equal(existsSync(join(dir, rel)), false, `${rel} should be gone`);
  }
  assert.match(readFileSync(join(dir, "CLAUDE.md"), "utf8"), /My own note/, "an edited file stays");
  assert.ok(existsSync(join(dir, "main.py")), "the code stays");
  assert.doesNotMatch(readFileSync(join(dir, ".gitignore"), "utf8"), /# Loxper/);
});

test("update refuses to go back to an older version, and a half-finished setup is recognized", () => {
  const dir = scratch();
  assert.equal(cli([".", "--no-template", "--extensions", "none", "--yes"], dir).status, 0);
  const file = join(dir, ".loxper/manifest.json");
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), loxper: "99.0.0" }));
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
  assert.match(out(none), /isn't a Loxper project/);

  const plain = scratch();
  assert.equal(cli([".", "--no-template", "--extensions", "none", "--yes"], plain).status, 0);
  const noTemplate = cli(["setup", "--yes"], plain);
  assert.equal(noTemplate.status, 1);
  assert.match(out(noTemplate), /no template/);

  // A template project whose app already exists (as before setup moved after the plan).
  const file = join(plain, ".loxper/manifest.json");
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), type: "web-app", stack: "nextjs-supabase" }));
  writeFileSync(join(plain, "package.json"), "{}");
  const built = cli(["setup", "--yes"], plain);
  assert.equal(built.status, 1);
  assert.match(out(built), /already set up/);
});

/** Puts a command on PATH, on every system: a Node script behind a shell script and a .cmd. */
function fakeCommand(bin, name, source) {
  const script = join(bin, `fake-${name}.mjs`);
  writeFileSync(script, source);
  writeFileSync(join(bin, name), `#!/bin/sh\nexec "${process.execPath}" "${script}" "$@"\n`);
  chmodSync(join(bin, name), 0o755);
  writeFileSync(join(bin, `${name}.cmd`), `@"${process.execPath}" "${script}" %*\r\n`);
  return join(bin, process.platform === "win32" ? `${name}.cmd` : name);
}

/**
 * A VS Code that keeps its extensions in installed.txt. `slow.one` fails the first time it's asked for (a dropped
 * download) and `never.there` always, both without stopping the others, as the real one behaves.
 */
function fakeCode(bin) {
  return fakeCommand(
    bin,
    "code",
    `import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const read = (f) => (existsSync(join(here, f)) ? readFileSync(join(here, f), "utf8").split("\\n").filter(Boolean) : []);
const args = process.argv.slice(2);
if (args.includes("--list-extensions")) { console.log(read("installed.txt").join("\\n")); process.exit(0); }
const ids = args.filter((a, i) => args[i - 1] === "--install-extension");
appendFileSync(join(here, "calls.txt"), ids.join(" ") + "\\n");
let failed = false;
for (const id of ids) {
  if (id === "never.there" || (id === "slow.one" && !read("tried.txt").includes(id))) { appendFileSync(join(here, "tried.txt"), id + "\\n"); failed = true; }
  else appendFileSync(join(here, "installed.txt"), id.toLowerCase() + "\\n");
}
process.exit(failed ? 1 : 0);
`,
  );
}

const lines = (file) => (existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : []);

/** A `pnpm` that installs vendor skills without the network: an empty skill and its line in skills-lock.json. */
function withFakePnpm(bin = scratch(), more = {}) {
  fakeCommand(
    bin,
    "pnpm",
    `import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const args = process.argv.slice(2);
const at = args.indexOf("add");
if (at < 0) process.exit(0);
const [source, ref] = args[at + 1].split("#");
const lock = existsSync("skills-lock.json") ? JSON.parse(readFileSync("skills-lock.json", "utf8")) : { skills: {} };
args.forEach((a, i) => {
  if (a !== "--skill") return;
  mkdirSync(".claude/skills/" + args[i + 1], { recursive: true });
  writeFileSync(".claude/skills/" + args[i + 1] + "/SKILL.md", "vendor");
  lock.skills[args[i + 1]] = { source, ref };
});
writeFileSync("skills-lock.json", JSON.stringify(lock));
`,
  );
  const path = bin + delimiter + (process.env.PATH ?? process.env.Path);
  const env = { ...GIT_ENV, ...more, PATH: path, ...(process.platform === "win32" ? { Path: path } : {}) };
  return (args, cwd) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env });
}

test("the website template: rules and skills, no app and no starter, and it changes into another template and back", () => {
  const run = withFakePnpm();
  const dir = join(scratch(), "my-site");
  const res = run([dir, "--type", "website", "--extensions", "none", "--yes"], tmpdir());
  assert.equal(res.status, 0, out(res));
  assert.match(out(res), /there's no starter/);
  const has = (rel) => existsSync(join(dir, rel));
  const read = (rel) => readFileSync(join(dir, rel), "utf8");
  const files = () => readdirSync(dir, { recursive: true }).map(String).filter((f) => !/^\.git([\\/]|$)/.test(f) && !f.endsWith("manifest.json")).sort();

  for (const rel of [".claude/rules/design-system.md", ".claude/skills/website-planning/SKILL.md", ".claude/skills/web-design-guidelines/SKILL.md", ".claude/commands/plan-project.md", ".claude/commands/site-checkup.md"]) assert.ok(has(rel), rel);
  for (const rel of ["package.json", "src", ".mcp.json", ".claude/rules/server.md"]) assert.ok(!has(rel), `${rel} shouldn't exist`);
  assert.match(read("docs/constitution/Tech.md"), /\| Framework \| Astro or Next\.js \| \| Proposed \|/);
  assert.doesNotMatch(read("docs/constitution/Tech.md"), /\{\{/, "nothing fills placeholders in, so there are none");
  assert.match(read(".claude/settings.json"), /"Bash\(git push origin staging\)"/);
  assert.equal(git(dir, "status", "--porcelain").stdout, "");

  const setup = run(["setup", "--yes"], dir);
  assert.equal(setup.status, 1);
  assert.match(out(setup), /has no starter app/);
  assert.match(out(run(["update", "--yes"], dir)), /Already up to date/);

  const before = files();
  const change = (args, type, message) => {
    const changed = run(["update", ...args, "--yes"], dir);
    assert.equal(changed.status, 0, out(changed));
    assert.equal(JSON.parse(read(".loxper/manifest.json")).type, type);
    git(dir, "add", "-A");
    git(dir, "commit", "-qm", message);
  };
  change(["--type", "web-app"], "web-app", "web app");
  assert.ok(has(".claude/rules/server.md") && has(".mcp.json") && !has(".claude/skills/site-design") && !has(".claude/rules/design-system.md"));
  assert.match(read("docs/constitution/Tech.md"), /Next\.js \(App Router/);
  assert.doesNotMatch(read(".claude/settings.json"), /git push origin staging/);
  change(["--type", "website"], "website", "website");
  assert.deepEqual(files(), before, "back to exactly the same files");
  change(["--no-template"], null, "none");
  assert.ok(!has(".claude/skills/site-design") && !has("skills-lock.json") && has(".claude/commands/plan-project.md"));

  writeFileSync(join(dir, "package.json"), "{}");
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "app");
  const late = run(["update", "--type", "website", "--yes"], dir);
  assert.equal(late.status, 1);
  assert.match(out(late), /package\.json exists/);
});

test("VS Code extensions: all in one call, checked against VS Code's own list, and a missing one is tried again", async () => {
  const { installExtensions, vscodeLocations } = await import("../dist/editors.js");
  const bin = scratch();
  const code = fakeCode(bin);
  assert.deepEqual(await installExtensions(code, ["PKief.material-icon-theme", "slow.one", "never.there"], bin), ["never.there"]);
  assert.deepEqual(lines(join(bin, "calls.txt")), ["PKief.material-icon-theme slow.one never.there", "slow.one", "never.there"]);
  assert.deepEqual(await installExtensions(join(bin, "no-such-code"), ["a.b"], bin), ["a.b"], "a VS Code that doesn't start is a failure, not a success");

  const windows = vscodeLocations("win32", { LOCALAPPDATA: "C:\\Users\\Ana\\AppData\\Local", ProgramFiles: "C:\\Program Files" });
  assert.deepEqual(windows, [
    "C:\\Users\\Ana\\AppData\\Local\\Programs\\Microsoft VS Code\\bin\\code.cmd",
    "C:\\Program Files\\Microsoft VS Code\\bin\\code.cmd",
  ]);
});

test("a template added while planning brings its own extensions, only when the owner took Loxper's at the start", () => {
  for (const [answer, installs] of [["all", true], ["none", false]]) {
    const bin = scratch();
    const run = withFakePnpm(bin, { LOXPER_VSCODE: fakeCode(bin) });
    const dir = join(scratch(), "my-site");
    const made = run([dir, "--extensions", answer, "--yes"], tmpdir());
    assert.equal(made.status, 0, out(made));
    const manifest = () => JSON.parse(readFileSync(join(dir, ".loxper/manifest.json"), "utf8"));
    assert.equal(manifest().type, null);
    assert.equal(manifest().extensions, installs);
    const general = lines(join(bin, "installed.txt"));
    assert.equal(general.includes("pkief.material-icon-theme"), installs);
    assert.ok(!general.includes("astro-build.astro-vscode"));

    const added = run(["update", "--type", "website", "--yes"], dir);
    assert.equal(added.status, 0, out(added));
    assert.equal(manifest().type, "website");
    assert.equal(manifest().extensions, installs);
    assert.equal(lines(join(bin, "installed.txt")).includes("astro-build.astro-vscode"), installs);
    assert.ok(existsSync(join(dir, ".claude/skills/website-planning/SKILL.md")));
    assert.match(readFileSync(join(dir, "docs/constitution/Tech.md"), "utf8"), /Astro or Next\.js/);
  }
});

test("any folder name works: the package name is made from it", async () => {
  const { packageName } = await import("../dist/packs.js");
  for (const [folder, name] of [["my-app", "my-app"], ["My App", "my-app"], ["Moj sajt Đorđe Čačak", "moj-sajt-djordje-cacak"], [".site_2.0-", "site_2.0"], ["Пројекат", "app"]]) {
    assert.equal(packageName(folder), name, folder);
  }
  const dir = scratch();
  const res = cli(["My App", "--extensions", "none", "--yes"], dir);
  assert.equal(res.status, 0, out(res));
  assert.ok(existsSync(join(dir, "My App/.loxper/manifest.json")));
});

test("every way a project starts switches the icon theme on, and planning knows every template there is", () => {
  const packs = fileURLToPath(new URL("../packs/", import.meta.url));
  for (const pack of ["core", "web-app", "website"]) {
    assert.equal(JSON.parse(readFileSync(join(packs, pack, "files/.vscode/settings.json"), "utf8"))["workbench.iconTheme"], "material-icon-theme", pack);
  }
  const shape = readFileSync(join(packs, "core/files/.claude/skills/discovery-questions/references/shape.md"), "utf8");
  for (const { value, disabled } of JSON.parse(cli(["--questions"]).stdout).advanced.options) {
    if (!disabled) assert.match(shape, new RegExp(`update --type ${value} --yes`), `shape.md can't add ${value}`);
  }
});

test("Windows: install.ps1 works where PowerShell refuses script files", { skip: process.platform !== "win32" && "Windows only" }, () => {
  const file = fileURLToPath(new URL("../install.ps1", import.meta.url));
  const powershell = (command) =>
    spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Restricted", "-Command", command], { encoding: "utf8", env: { ...GIT_ENV, LOXPER_PACKAGE: "create-specpilot@0.5.0" } });
  // An older package that is on npm: this proves the way in, not what's in the box.
  const res = powershell(`& ([scriptblock]::Create((Get-Content -Raw '${file}'))) --version`);
  assert.match(res.stdout, /0\.5\.0/, out(res));
});

test("the website template's texts: short rules, skills with a description, and every file they point to exists", () => {
  const files = fileURLToPath(new URL("../packs/website/files/.claude", import.meta.url));
  const all = readdirSync(files, { recursive: true }).map(String).filter((f) => f.endsWith(".md"));
  for (const f of all) {
    const text = readFileSync(join(files, f), "utf8");
    if (/^rules/.test(f)) assert.ok(text.trimEnd().split("\n").length <= 50, `${f} is longer than 50 lines`);
    if (f.endsWith("SKILL.md")) {
      assert.ok(text.trimEnd().split("\n").length <= 200, `${f} is longer than 200 lines`);
      assert.match(text, /^---\nname: [a-z-]+\ndescription: .{60,}\n---\n/, f);
    }
    for (const [, ref] of text.matchAll(/`(references\/[\w.-]+)`/g)) {
      const skill = join(files, f.split(/[\\/]/).slice(0, 2).join("/"));
      assert.ok(existsSync(join(skill, ref)), `${f} points to ${ref}, which doesn't exist`);
    }
    for (const [, name] of text.matchAll(/`([a-z]+(?:-[a-z]+)+)` skill/g)) {
      const known = [files, fileURLToPath(new URL("../packs/core/files/.claude", import.meta.url))].some((root) => existsSync(join(root, "skills", name)));
      assert.ok(known, `${f} names the skill ${name}, which doesn't exist`);
    }
  }
});

test("the website template: every tool that opens pages in a browser blocks the same analytics hosts", () => {
  const e2e = readFileSync(fileURLToPath(new URL("../packs/website/files/.claude/skills/site-testing/references/e2e.md", import.meta.url)), "utf8");
  const inTests = /const TRACKERS = \/(.+)\/;/.exec(e2e)[1].replaceAll("\\", "").split("|").sort();
  const inUnlighthouse = [...e2e.matchAll(/'\*([\w.-]+)\*'/g)].map(([, host]) => host).sort();
  assert.ok(inTests.length > 3);
  assert.deepEqual(inUnlighthouse, inTests);
});

test("the agent limit: 10 by default, chosen with --agents, changed with update --agents, refused when out of range", () => {
  const dir = scratch();
  assert.equal(cli([".", "--no-template", "--extensions", "none", "--yes"], dir).status, 0);
  const manifest = () => JSON.parse(readFileSync(join(dir, ".loxper/manifest.json"), "utf8"));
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
  assert.equal(quoteForCmd("Initial commit from Loxper"), '"Initial commit from Loxper"');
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
