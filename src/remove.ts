import { existsSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { LEGACY, PROJECT_DIR } from "./brand.js";
import { frameworkBlocks, GITIGNORE_HEADER, hashFile, LEGACY_GITIGNORE_HEADER, type Manifest } from "./packs.js";

export interface RemovePlan {
  /** Files Loxper added that are exactly as it added them: deleted. */
  remove: string[];
  /** Files Loxper added that you changed since: kept. */
  keep: string[];
}

/** What `remove` would do: only files Loxper installed and nobody changed are deleted. */
export function planRemove(target: string, manifest: Manifest): RemovePlan {
  const plan: RemovePlan = { remove: [], keep: [] };
  for (const [rel, installed] of Object.entries(manifest.files)) {
    const current = hashFile(target, rel);
    if (current === null) continue;
    (current === installed ? plan.remove : plan.keep).push(rel);
  }
  return plan;
}

/** Deletes the planned files, the folders they leave empty, .loxper/ (and Specpilot's .specpilot/) and the .gitignore lines. */
export function applyRemove(target: string, plan: RemovePlan, gitignoreLines: string[]): void {
  for (const rel of plan.remove) {
    const file = join(target, rel);
    // Next.js keeps its own block in AGENTS.md: leave that, remove ours.
    const blocks = rel === "AGENTS.md" ? frameworkBlocks(readFileSync(file, "utf8")) : "";
    if (blocks) writeFileSync(file, blocks + "\n");
    else rmSync(file);
    removeEmptyFolders(target, dirname(file));
  }
  for (const dir of [PROJECT_DIR, LEGACY.dir]) rmSync(join(target, dir), { recursive: true, force: true });
  removeGitignoreBlock(target, gitignoreLines);
}

function removeEmptyFolders(target: string, dir: string): void {
  while (dir !== target && dir.startsWith(target) && existsSync(dir) && readdirSync(dir).length === 0) {
    rmdirSync(dir);
    dir = dirname(dir);
  }
}

/** Removes the "# Loxper" (or "# Specpilot") block that setup appended to .gitignore, and only its known lines. */
function removeGitignoreBlock(target: string, known: string[]): void {
  const file = join(target, ".gitignore");
  if (!existsSync(file)) return;
  const lines = readFileSync(file, "utf8").split("\n");
  let start = lines.indexOf(GITIGNORE_HEADER);
  if (start === -1) start = lines.indexOf(LEGACY_GITIGNORE_HEADER);
  if (start === -1) return;
  let end = start + 1;
  while (end < lines.length && known.includes(lines[end].trim())) end++;
  // The blank line setup put before the block goes with it.
  const from = start > 0 && lines[start - 1] === "" ? start - 1 : start;
  lines.splice(from, end - from);
  writeFileSync(file, lines.join("\n"));
}
