import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const cli = (args, cwd = tmpdir()) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8" });

test("--help and --version", () => {
  assert.equal(cli(["--help"]).status, 0);
  assert.match(cli(["--version"]).stdout, /^\d+\.\d+\.\d+/);
});

test("--questions lists web app as the only available type, with its stack and extensions", () => {
  const res = cli(["--questions"]);
  assert.equal(res.status, 0);
  const q = JSON.parse(res.stdout);
  const byId = Object.fromEntries(q.questions.map((x) => [x.id, x]));
  assert.deepEqual(
    byId.type.options.map((o) => [o.value, o.disabled]),
    [["web-app", false], ["mobile-app", true], ["website", true]],
  );
  assert.deepEqual(byId.stack.options.map((o) => o.value), ["nextjs-supabase"]);
  assert.ok(byId.extensions.options.length > 0);
});

test("refuses what it can't build, before touching anything", () => {
  const dir = mkdtempSync(join(tmpdir(), "specpilot-test-"));
  const cases = [
    [["app", "--type", "mobile-app", "--yes"], /coming soon/],
    [["app", "--type", "nope", "--yes"], /Unknown type/],
    [["app", "--stack", "nope", "--yes"], /Unknown stack/],
    [["--yes"], /first argument/],
    [["My App", "--yes"], /lowercase/],
  ];
  for (const [args, message] of cases) {
    const res = cli(args, dir);
    assert.equal(res.status, 1, args.join(" "));
    assert.match(res.stdout + res.stderr, message);
  }
  writeFileSync(join(dir, "stray.txt"), "x");
  const res = cli([".", "--yes"], dir);
  assert.equal(res.status, 1);
  assert.match(res.stdout + res.stderr, /isn't empty|lowercase/);
});
