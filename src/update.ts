import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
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
export const INCOMING_DIR = ".specpilot/incoming";

/** Files a manifest may list that are generated per project, not shipped in a pack: never removed. */
const GENERATED = new Set([".vscode/extensions.json"]);

export interface UpdatePlan {
  /** New in this version: added. */
  add: string[];
  /** Changed in this version, untouched by you: replaced. */
  update: string[];
  /** Changed in this version and edited by you: the new version goes to .specpilot/incoming/. */
  merge: string[];
  /** Gone in this version, untouched by you: deleted. */
  remove: string[];
  /** Your edits to files this version didn't change, or files gone in this version that you edited: left alone. */
  keep: string[];
  /** Files you deleted: not brought back. */
  deleted: string[];
  /** Hashes for the new manifest. */
  hashes: Record<string, string>;
  /** Source of every file the plan writes. */
  sources: Map<string, string>;
}

export function hasChanges(plan: UpdatePlan): boolean {
  return plan.add.length + plan.update.length + plan.merge.length + plan.remove.length > 0;
}

/** Hash of the project's file as Specpilot 0.1.0 recorded it (AGENTS.md including Next.js's block). */
function legacyHash(target: string, rel: string): string | null {
  const full = join(target, rel);
  return existsSync(full) ? sha256(readFileSync(full)) : null;
}

export function planUpdate(target: string, manifest: Manifest, packs: Pack[]): UpdatePlan {
  const files = workflowFiles(packs.map((p) => p.id));
  const owned = new Set([...(manifest.projectOwned ?? []), ...packs.flatMap((p) => p.projectOwned ?? [])]);
  const plan: UpdatePlan = { add: [], update: [], merge: [], remove: [], keep: [], deleted: [], hashes: {}, sources: files };

  for (const [rel, src] of files) {
    const upstream = trackedHash(rel, readFileSync(src));
    const old = manifest.files[rel];
    const current = hashFile(target, rel);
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
    if (files.has(rel) || GENERATED.has(rel)) continue;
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
  for (const rel of plan.remove) rmSync(join(target, rel));

  saveManifest(target, {
    ...manifest,
    specpilot: version,
    updatedAt: new Date().toISOString(),
    projectOwned: [...new Set([...(manifest.projectOwned ?? []), ...packs.flatMap((p) => p.projectOwned ?? [])])],
    files: plan.hashes,
  });
}
