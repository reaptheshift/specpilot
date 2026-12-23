import { spawn, spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { t } from "./i18n.js";

const isWindows = process.platform === "win32";

/**
 * How to start a command. On Windows, a real .exe (git) starts directly. A .cmd or .bat shim (pnpm, npx,
 * code) can only start through cmd.exe, and Node joins the arguments for it with plain spaces: so each
 * argument is quoted here, or "Initial commit from Loxper" and paths with spaces fall apart.
 */
export function commandLine(cmd: string, args: string[]): { file: string; args: string[]; shell: boolean } {
  if (!isWindows) return { file: cmd, args, shell: false };
  const full = which(cmd);
  if (full && /\.exe$/i.test(full)) return { file: full, args, shell: false };
  return { file: quoteForCmd(full ?? cmd), args: args.map(quoteForCmd), shell: true };
}

/** One argument for cmd.exe: plain words stay as they are, anything else goes in double quotes. */
export function quoteForCmd(arg: string): string {
  return /^[\w@+=:,./\\#*-]+$/.test(arg) ? arg : `"${arg.replace(/"/g, '""')}"`;
}

/** Everything the external tools printed, kept for the log file shown when a step fails. */
const transcript: string[] = [];

export class CommandError extends Error {
  constructor(
    message: string,
    readonly output: string,
  ) {
    super(message);
  }
}

export interface RunOptions {
  cwd: string;
  env?: Record<string, string>;
}

/** Runs a command without a terminal, collects its output and rejects with that output if it fails. */
export function run(cmd: string, args: string[], opts: RunOptions): Promise<string> {
  const line = `$ ${cmd} ${args.join(" ")}   (in ${opts.cwd})`;
  transcript.push(line);
  return new Promise((resolve, reject) => {
    const started = commandLine(cmd, args);
    const child = spawn(started.file, started.args, {
      cwd: opts.cwd,
      env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1", ...opts.env },
      stdio: ["ignore", "pipe", "pipe"],
      shell: started.shell,
    });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("error", (err) => {
      transcript.push(output, String(err));
      reject(new CommandError(t(`Could not start ${cmd}: ${err.message}`, `${cmd} ne može da se pokrene: ${err.message}`), output));
    });
    child.on("close", (code) => {
      transcript.push(output);
      if (code === 0) resolve(output);
      else {
        const ran = `${cmd} ${args.slice(0, 2).join(" ")}`;
        reject(new CommandError(t(`${ran} exited with code ${code}`, `${ran} je stao sa kodom ${code}`), output));
      }
    });
  });
}

/** Like run, but returns null instead of throwing. For probes such as `git rev-parse`. */
export function tryRunSync(cmd: string, args: string[], cwd: string): string | null {
  const line = commandLine(cmd, args);
  const res = spawnSync(line.file, line.args, { cwd, encoding: "utf8", shell: line.shell });
  return res.status === 0 ? res.stdout.trim() : null;
}

/** Finds an executable on PATH (no shell involved). */
export function which(cmd: string): string | null {
  const exts = isWindows ? (process.env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";") : [""];
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const full = join(dir, cmd + ext.toLowerCase());
      if (existsSync(full)) return full;
      const upper = join(dir, cmd + ext);
      if (existsSync(upper)) return upper;
    }
  }
  return null;
}

/** The last lines of a command's output, for an error message. */
export function tail(output: string, lines = 15): string {
  return output.trim().split("\n").slice(-lines).join("\n");
}

/** Writes everything run so far to a temp file and returns its path. */
export function saveTranscript(): string {
  const file = join(tmpdir(), `create-loxper-${Date.now()}.log`);
  writeFileSync(file, transcript.join("\n"));
  return file;
}
