#!/usr/bin/env node
// The last create-specpilot: Specpilot is called Loxper now. It says so on stderr and runs create-loxper with the
// same arguments, in the same terminal, and exits with its exit code.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";

const args = process.argv.slice(2);
// stderr only: --questions prints JSON on stdout and --version a bare number, and agents parse both.
console.error(`Specpilot is called Loxper now: running create-loxper (npx create-loxper@latest ${args.join(" ")}).`.replace(" )", ")"));

const isWindows = process.platform === "win32";
// The same rule as create-loxper's own quoting: plain words stay, anything else goes in double quotes for cmd.exe.
const quoteForCmd = (arg) => (/^[\w@+=:,./\\#*-]+$/.test(arg) ? arg : `"${arg.replace(/"/g, '""')}"`);

function which(cmd) {
  const exts = isWindows ? (process.env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";") : [""];
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!dir) continue;
    for (const ext of exts) for (const name of [cmd + ext.toLowerCase(), cmd + ext]) if (existsSync(join(dir, name))) return join(dir, name);
  }
  return null;
}

// `pnpm create specpilot` stays with pnpm; everything else goes through npx.
const viaPnpm = /^pnpm\//.test(process.env.npm_config_user_agent ?? "") && which("pnpm");
const [cmd, pre] = viaPnpm ? ["pnpm", ["dlx", "create-loxper@latest"]] : ["npx", ["--yes", "create-loxper@latest"]];
const full = which(cmd);
const direct = !isWindows || (full && /\.exe$/i.test(full));
const child = direct
  ? spawn(full ?? cmd, [...pre, ...args], { stdio: "inherit" })
  : spawn(quoteForCmd(full ?? cmd), [...pre, ...args].map(quoteForCmd), { stdio: "inherit", shell: true });

// Ctrl+C reaches create-loxper too (same terminal): wait for it to clean up instead of exiting first.
process.on("SIGINT", () => {});
child.on("error", (e) => {
  console.error(`Couldn't start ${cmd}: ${e.message}\nRun it yourself: npx create-loxper@latest ${args.join(" ")}`);
  process.exit(1);
});
child.on("close", (code, signal) => process.exit(code ?? (signal === "SIGINT" ? 130 : 1)));
