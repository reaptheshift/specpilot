import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { run, which } from "./run.js";

/** VS Code's command-line tool: on PATH, or inside the app on macOS when the `code` command isn't installed. */
export function findVSCode(): string | null {
  const onPath = which("code");
  if (onPath) return onPath;
  if (process.platform === "darwin") {
    const app = "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code";
    for (const p of [app, join(homedir(), app)]) if (existsSync(p)) return p;
  }
  return null;
}

/** Installs each extension in VS Code; returns the ids that failed. Never throws. */
export async function installExtensions(code: string, ids: string[], cwd: string): Promise<string[]> {
  const failed: string[] = [];
  for (const id of ids) {
    try {
      await run(code, ["--install-extension", id], { cwd });
    } catch {
      failed.push(id);
    }
  }
  return failed;
}
