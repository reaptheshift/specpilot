import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

/** The packs folder ships next to dist/ in the npm package. */
export const PACKS_DIR = fileURLToPath(new URL("../packs/", import.meta.url));
export const PACKAGE_ROOT = dirname(PACKS_DIR.replace(/[\\/]$/, ""));

export type Status = "available" | "coming-soon";

export interface Stack {
  id: string;
  label: string;
  hint?: string;
  recommended?: boolean;
  status: Status;
}

export interface Pack {
  id: string;
  label: string;
  hint?: string;
  description?: string;
  status?: Status;
  stacks?: Stack[];
  /** Files that belong to the project once installed: an update never replaces them. */
  projectOwned?: string[];
  gitignore?: string[];
  vendorSkills?: { source: string; skills: string[] }[];
  editorExtensions?: { id: string; label: string; hint?: string }[];
}

/** Order of the "What are we building?" menu. */
const MENU_ORDER = ["web-app", "mobile-app", "website"];

export function loadPack(id: string): Pack {
  return JSON.parse(readFileSync(join(PACKS_DIR, id, "pack.json"), "utf8")) as Pack;
}

/** Every pack a user can pick (or see as coming soon), in menu order. */
export function loadProjectTypes(): Pack[] {
  const ids = readdirSync(PACKS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== "core" && existsSync(join(PACKS_DIR, d.name, "pack.json")))
    .map((d) => d.name);
  const rank = (id: string) => (MENU_ORDER.includes(id) ? MENU_ORDER.indexOf(id) : MENU_ORDER.length);
  return ids.sort((a, b) => rank(a) - rank(b)).map(loadPack);
}

export function packFilesDir(packId: string): string {
  return join(PACKS_DIR, packId, "files");
}

/** Lists a pack's files as project-relative paths with forward slashes. */
export function listPackFiles(packId: string): string[] {
  const root = packFilesDir(packId);
  if (!existsSync(root)) return [];
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === ".DS_Store") continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else out.push(relative(root, full).split(sep).join("/"));
    }
  };
  walk(root);
  return out.sort();
}

export interface CopyResult {
  written: string[];
  /** Files that already existed in the project and were left alone. */
  kept: string[];
}

/**
 * Copies a pack's files into the project. With overwrite false, an existing file is kept,
 * except the files named in `sidecar`: those get the new version next to them as <name>.specpilot.md.
 */
export function copyPack(
  packId: string,
  target: string,
  opts: { overwrite: boolean; skip?: string[]; sidecar?: string[] },
): CopyResult {
  const result: CopyResult = { written: [], kept: [] };
  for (const rel of listPackFiles(packId)) {
    if (opts.skip?.includes(rel)) continue;
    const from = join(packFilesDir(packId), rel);
    let to = join(target, rel);
    let out = rel;
    if (existsSync(to) && !opts.overwrite) {
      if (!opts.sidecar?.includes(rel)) {
        result.kept.push(rel);
        continue;
      }
      out = rel.replace(/\.md$/, ".specpilot.md");
      to = join(target, out);
    }
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
    result.written.push(out);
  }
  return result;
}

export function sha256(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

export interface Manifest {
  specpilot: string;
  type: string;
  stack: string | null;
  createdAt: string;
  projectOwned: string[];
  files: Record<string, string>;
}

/** Records what Specpilot installed, so a later update can tell untouched files from edited ones. */
export function writeManifest(target: string, m: Omit<Manifest, "files">, files: string[]): void {
  const hashes: Record<string, string> = {};
  for (const rel of [...new Set(files)].sort()) {
    const full = join(target, rel);
    if (existsSync(full)) hashes[rel] = sha256(full);
  }
  const dir = join(target, ".specpilot");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "manifest.json"), JSON.stringify({ ...m, files: hashes }, null, 2) + "\n");
}

/** Appends lines to .gitignore that aren't there yet. */
export function ensureGitignore(target: string, lines: string[]): void {
  const file = join(target, ".gitignore");
  const current = existsSync(file) ? readFileSync(file, "utf8") : "";
  const have = new Set(current.split(/\r?\n/).map((l) => l.trim()));
  const missing = lines.filter((l) => !have.has(l));
  if (missing.length === 0) return;
  const sep = current === "" || current.endsWith("\n") ? "" : "\n";
  writeFileSync(file, current + sep + "\n# Specpilot\n" + missing.join("\n") + "\n");
}
