import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { run, which } from "./run.js";

export interface Editor {
  id: string;
  name: string;
  bin: string;
}

/** Editors whose CLI can install VS Code extensions, with the macOS app paths used when the CLI isn't on PATH. */
const KNOWN = [
  { id: "code", name: "VS Code", mac: "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code" },
  { id: "cursor", name: "Cursor", mac: "/Applications/Cursor.app/Contents/Resources/app/bin/cursor" },
  { id: "windsurf", name: "Windsurf", mac: "/Applications/Windsurf.app/Contents/Resources/app/bin/windsurf" },
];

export function detectEditors(): Editor[] {
  const found: Editor[] = [];
  for (const e of KNOWN) {
    let bin = which(e.id);
    if (!bin && process.platform === "darwin") {
      for (const p of [e.mac, join(homedir(), e.mac)]) if (existsSync(p)) bin = p;
    }
    if (bin) found.push({ id: e.id, name: e.name, bin });
  }
  return found;
}

/** Installs each extension; returns the ids that failed. Never throws. */
export async function installExtensions(editor: Editor, ids: string[], cwd: string): Promise<string[]> {
  const failed: string[] = [];
  for (const id of ids) {
    try {
      await run(editor.bin, ["--install-extension", id], { cwd });
    } catch {
      failed.push(id);
    }
  }
  return failed;
}
