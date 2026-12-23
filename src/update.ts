import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { LEGACY, MOVED_PATHS, PROJECT_DIR } from "./brand.js";
import { t } from "./i18n.js";
import {
  composeAgentsMd,
  frameworkBlocks,
  hashFile,
  type Manifest,
  type Pack,
  saveManifest,
  sha256,
  trackedHash,
  workflowFiles,
} from "./packs.js";

/** Where the new version of a file you edited is put, for you to merge. Claude Code doesn't load it from there. */
export const INCOMING_DIR = `${PROJECT_DIR}/incoming`;
export const LEGACY_INCOMING_DIR = `${LEGACY.dir}/incoming`;

/** Files a manifest may list that are generated per project, not shipped in a pack: never removed. */
const GENERATED = new Set([".vscode/extensions.json"]);

export interface UpdatePlan {
  /** New in this version: added. */
  add: string[];
  /** Changed in this version, untouched by you: replaced. */
  update: string[];
  /** Changed in this version and edited by you: the new version goes to .loxper/incoming/. */
  merge: string[];
  /** Gone in this version, untouched by you: deleted. */
  remove: string[];
  /** Your edits to files this version didn't change, or files gone in this version that you edited: left alone. */
  keep: string[];
  /** Files you deleted: not brought back. */
  deleted: string[];
  /** Files that moved in this version (the guide, with the rename): your file is moved first, then handled as above. */
  moves: { from: string; to: string }[];
  /** Hashes for the new manifest. */
  hashes: Record<string, string>;
  /** Source of every file the plan writes. */
  sources: Map<string, string>;
}

export function hasChanges(plan: UpdatePlan): boolean {
  return plan.add.length + plan.update.length + plan.merge.length + plan.remove.length + plan.moves.length > 0;
}

/** Hash of the project's file as Specpilot 0.1.0 recorded it (AGENTS.md including Next.js's block). */
function legacyHash(target: string, rel: string): string | null {
  const full = join(target, rel);
  return existsSync(full) ? sha256(readFileSync(full)) : null;
}

export function planUpdate(target: string, manifest: Manifest, packs: Pack[]): UpdatePlan {
  const files = workflowFiles(packs.map((p) => p.id));
  const owned = new Set([...(manifest.projectOwned ?? []), ...packs.flatMap((p) => p.projectOwned ?? [])]);
  const plan: UpdatePlan = { add: [], update: [], merge: [], remove: [], keep: [], deleted: [], moves: [], hashes: {}, sources: files };
  // A file that moved: its old path stands in for the new one, so the cases below treat it as the same file.
  const movedFrom = (rel: string) => {
    const from = MOVED_PATHS[rel];
    return from && !existsSync(join(target, rel)) && (manifest.files[from] !== undefined || existsSync(join(target, from))) ? from : null;
  };
  const replaced = new Set<string>();

  for (const [rel, src] of files) {
    const upstream = trackedHash(rel, readFileSync(src));
    const from = movedFrom(rel);
    if (from) replaced.add(from);
    const old = manifest.files[rel] ?? (from ? manifest.files[from] : undefined);
    const current = hashFile(target, rel) ?? (from ? hashFile(target, from) : null);
    if (from && current !== null) plan.moves.push({ from, to: rel });
    const untouched = old !== undefined && (current === old || (rel === "AGENTS.md" && legacyHash(target, rel) === old));

    if (owned.has(rel)) {
      // The project's own files (its docs, its settings): only added if this version introduces them.
      if (current === null && old === undefined) {
        plan.add.push(rel);
        plan.hashes[rel] = upstream;
      } else if (old !== undefined) plan.hashes[rel] = old;
      continue;
    }
    if (current === null) {
      if (old === undefined) {
        plan.add.push(rel);
        plan.hashes[rel] = upstream;
      } else {
        plan.deleted.push(rel);
        plan.hashes[rel] = old;
      }
      continue;
    }
    if (current === upstream) {
      plan.hashes[rel] = upstream;
    } else if (old === upstream) {
      plan.keep.push(rel);
      plan.hashes[rel] = upstream;
    } else if (untouched) {
      plan.update.push(rel);
      plan.hashes[rel] = upstream;
    } else {
      plan.merge.push(rel);
      plan.hashes[rel] = upstream;
    }
  }

  for (const [rel, old] of Object.entries(manifest.files)) {
    if (files.has(rel) || GENERATED.has(rel) || replaced.has(rel)) continue;
    const current = hashFile(target, rel);
    if (current === null) continue;
    if (current === old) plan.remove.push(rel);
    else plan.keep.push(rel);
  }
  return plan;
}

/** Writes the plan into the project and saves the new manifest. */
export function applyUpdate(target: string, manifest: Manifest, packs: Pack[], plan: UpdatePlan, version: string): void {
  rmSync(join(target, INCOMING_DIR), { recursive: true, force: true });
  for (const { from, to } of plan.moves) {
    mkdirSync(dirname(join(target, to)), { recursive: true });
    renameSync(join(target, from), join(target, to));
    removeEmptyFolders(target, dirname(join(target, from)));
  }
  const write = (rel: string, dest: string) => {
    const src = plan.sources.get(rel)!;
    mkdirSync(dirname(dest), { recursive: true });
    if (rel === "AGENTS.md" && existsSync(join(target, rel))) {
      // Keep the framework's block that `next dev` maintains at the end of AGENTS.md.
      const blocks = frameworkBlocks(readFileSync(join(target, rel), "utf8"));
      writeFileSync(dest, composeAgentsMd(readFileSync(src, "utf8"), blocks));
    } else copyFileSync(src, dest);
  };
  for (const rel of [...plan.add, ...plan.update]) write(rel, join(target, rel));
  for (const rel of plan.merge) write(rel, join(target, INCOMING_DIR, rel));
  for (const rel of plan.remove) {
    rmSync(join(target, rel));
    removeEmptyFolders(target, dirname(join(target, rel)));
  }

  saveManifest(target, {
    ...manifest,
    loxper: version,
    updatedAt: new Date().toISOString(),
    projectOwned: [...new Set([...(manifest.projectOwned ?? []), ...packs.flatMap((p) => p.projectOwned ?? [])])],
    files: plan.hashes,
  });
}

/** Removes the folders a removed or moved file left empty, up to the project folder. */
export function removeEmptyFolders(target: string, dir: string): void {
  while (dir !== target && dir.startsWith(target) && existsSync(dir) && readdirSync(dir).length === 0) {
    rmdirSync(dir);
    dir = dirname(dir);
  }
}

/** What moving a Specpilot project over to Loxper finds before it changes anything. */
export interface LegacyScan {
  /** Files in .specpilot/incoming/ that haven't been merged yet. */
  pending: string[];
  /** A .specpilot/setup/ folder left by a stopped setup. */
  setupLeftover: boolean;
  /** .loxper/ exists without a manifest; what is in it besides setup/. */
  strayNew: string[];
  /** The two lines of .prettierignore that name the old folders. */
  prettierLines: string[];
  /** AGENTS.specpilot.md / CLAUDE.specpilot.md: old copies to merge by hand. */
  sidecars: string[];
}

export function scanLegacy(target: string): LegacyScan {
  const list = (dir: string): string[] => {
    const full = join(target, dir);
    if (!existsSync(full)) return [];
    const out: string[] = [];
    const walk = (d: string, rel: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        if (e.name === ".DS_Store") continue;
        if (e.isDirectory()) walk(join(d, e.name), rel + e.name + "/");
        else out.push(rel + e.name);
      }
    };
    walk(full, "");
    return out.sort();
  };
  const prettier = join(target, ".prettierignore");
  const prettierLines = existsSync(prettier)
    ? readFileSync(prettier, "utf8").split(/\r?\n/).filter((l) => PRETTIER_RENAMES[l.trim()] !== undefined).map((l) => l.trim())
    : [];
  return {
    pending: list(LEGACY_INCOMING_DIR),
    setupLeftover: existsSync(join(target, LEGACY.dir, "setup")),
    strayNew: existsSync(join(target, PROJECT_DIR)) ? readdirSync(join(target, PROJECT_DIR)).filter((e) => e !== "setup" && e !== ".DS_Store") : [],
    prettierLines,
    sidecars: ["AGENTS", "CLAUDE"].map((n) => `${n}${LEGACY.dir}.md`).filter((f) => existsSync(join(target, f))),
  };
}

/** Whole lines of .prettierignore that name Specpilot's folders, and what they become. */
const PRETTIER_RENAMES: Record<string, string> = {
  [LEGACY.dir]: PROJECT_DIR,
  "docs/agents/specpilot": "docs/agents/loxper",
};

/**
 * Moves a Specpilot project's folder to `.loxper/` and fixes the two lines of .prettierignore that name the old
 * folders. Run by `update` after the owner confirmed, before applyUpdate. Safe to run again after a stop.
 */
export function migrateLegacy(target: string): void {
  const oldDir = join(target, LEGACY.dir);
  const newDir = join(target, PROJECT_DIR);
  rmSync(join(oldDir, "setup"), { recursive: true, force: true });
  if (existsSync(newDir)) {
    rmSync(join(newDir, "setup"), { recursive: true, force: true });
    if (readdirSync(newDir).filter((e) => e !== ".DS_Store").length > 0) {
      throw new Error(
        t(
          `${PROJECT_DIR}/ already exists and isn't empty: move what's in it out of the way, then run update again.`,
          `${PROJECT_DIR}/ već postoji i nije prazan: skloni ono što je u njemu, pa ponovo pokreni update.`,
        ),
      );
    }
    rmSync(newDir, { recursive: true, force: true });
  }
  try {
    renameSync(oldDir, newDir);
  } catch {
    // Windows can't rename a folder with a file open in it: copy, then delete with retries.
    cpSync(oldDir, newDir, { recursive: true });
    rmSync(oldDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
  const prettier = join(target, ".prettierignore");
  if (existsSync(prettier)) {
    const text = readFileSync(prettier, "utf8");
    const next = text
      .split("\n")
      .map((line) => {
        const to = PRETTIER_RENAMES[line.trim()];
        return to === undefined ? line : line.replace(line.trim(), to);
      })
      .join("\n");
    if (next !== text) writeFileSync(prettier, next);
  }
}
