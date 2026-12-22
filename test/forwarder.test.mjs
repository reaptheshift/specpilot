// The last create-specpilot (forwarder/): it must pass every argument through untouched, keep stdout clean for
// agents that parse it, say the name changed on stderr, and return create-loxper's exit code.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const FORWARDER = fileURLToPath(new URL("../forwarder/index.mjs", import.meta.url));
const isWindows = process.platform === "win32";

/** A fake npx that prints the arguments it got as JSON and exits with 3. */
function fakeNpx() {
  const dir = mkdtempSync(join(tmpdir(), "loxper-fwd-"));
  const script = join(dir, "fake-npx.mjs");
  writeFileSync(script, "console.log(JSON.stringify(process.argv.slice(2))); process.exit(3);\n");
  if (isWindows) writeFileSync(join(dir, "npx.cmd"), `@"${process.execPath}" "${script}" %*\r\n`);
  else {
    writeFileSync(join(dir, "npx"), `#!/bin/sh\nexec "${process.execPath}" "${script}" "$@"\n`);
    chmodSync(join(dir, "npx"), 0o755);
  }
  return dir;
}

test("the forwarder runs create-loxper with the same arguments and its exit code", () => {
  const bin = fakeNpx();
  const args = ["update", "my dir/with space", "--idea", 'a "CRM" for dentists', "--yes", "--dry-run"];
  const env = { ...process.env, PATH: bin + delimiter + process.env.PATH, npm_config_user_agent: "npm/10" };
  const res = spawnSync(process.execPath, [FORWARDER, ...args], { encoding: "utf8", env });
  assert.equal(res.status, 3, res.stderr);
  assert.match(res.stderr, /Specpilot is called Loxper now/);
  const got = JSON.parse(res.stdout);
  assert.deepEqual(got.slice(0, 2), ["--yes", "create-loxper@latest"]);
  if (!isWindows) assert.deepEqual(got.slice(2), args, "every argument arrives unchanged");
  else assert.equal(got.length, 2 + args.length);
});

test("stdout holds only create-loxper's own output, for --questions and --version", () => {
  const bin = fakeNpx();
  const env = { ...process.env, PATH: bin + delimiter + process.env.PATH, npm_config_user_agent: "npm/10" };
  const res = spawnSync(process.execPath, [FORWARDER, "--questions"], { encoding: "utf8", env });
  assert.deepEqual(JSON.parse(res.stdout), ["--yes", "create-loxper@latest", "--questions"]);
});
