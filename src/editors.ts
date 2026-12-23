import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { posix, win32 } from "node:path";
import { run, which } from "./run.js";

/**
 * Where VS Code's installers put its command-line tool. Needed when `code` isn't on PATH: on a Mac it never is by
 * itself, and on Windows a terminal opened before VS Code was installed doesn't see it.
 */
export function vscodeLocations(platform: NodeJS.Platform = process.platform, env: NodeJS.ProcessEnv = process.env, home = homedir()): string[] {
  if (platform === "darwin") {
    const app = "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code";
    return [app, posix.join(home, app)];
  }
  if (platform === "win32") {
    const programs = [win32.join(env.LOCALAPPDATA ?? win32.join(home, "AppData", "Local"), "Programs"), env.ProgramFiles, env["ProgramFiles(x86)"]];
    return programs.filter((dir) => dir !== undefined).map((dir) => win32.join(dir, "Microsoft VS Code", "bin", "code.cmd"));
  }
  return [];
}

/**
 * VS Code's command-line tool: on PATH, or where its installer put it. LOXPER_VSCODE names it for an install
 * somewhere else (a portable one), or is "none" to leave VS Code alone: Loxper's own tests set that.
 */
export function findVSCode(): string | null {
  const named = process.env.LOXPER_VSCODE;
  if (named) return named === "none" ? null : named;
  return which("code") ?? vscodeLocations().find((file) => existsSync(file)) ?? null;
}

/**
 * Installs the extensions in VS Code and returns the ids that aren't there afterwards. Never throws. All of them go
 * in one call (one start of VS Code instead of one each), then VS Code's own list says what is really installed,
 * and what's missing (a dropped download, a file in use on Windows) is tried again on its own.
 */
export async function installExtensions(code: string, ids: string[], cwd: string): Promise<string[]> {
  const install = (list: string[]) =>
    run(code, list.flatMap((id) => ["--install-extension", id]), { cwd }).then(
      () => true,
      () => false,
    );
  const missingFrom = async (list: string[]): Promise<string[] | null> => {
    try {
      const have = new Set((await run(code, ["--list-extensions"], { cwd })).split(/\r?\n/).map((line) => line.trim().toLowerCase()));
      return list.filter((id) => !have.has(id.toLowerCase()));
    } catch {
      return null;
    }
  };

  const ok = await install(ids);
  const missing = (await missingFrom(ids)) ?? (ok ? [] : ids);
  if (missing.length === 0) return [];
  const failed: string[] = [];
  for (const id of missing) if (!(await install([id]))) failed.push(id);
  return (await missingFrom(missing)) ?? failed;
}
