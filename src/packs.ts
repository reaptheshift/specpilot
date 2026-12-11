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
  /** "language": a language pack (lang-sr), added on top of the others; never in the menu. */
  kind?: "language";
  label: string;
  hint?: string;
  description?: string;
  status?: Status;
  stacks?: Stack[];
  /** Exact versions of the tools and packages the stack installs. */
  versions?: Record<string, string>;
  /** Files that belong to the project once installed: an update never replaces them. */
  projectOwned?: string[];
  gitignore?: string[];
  vendorSkills?: { source: string; ref?: string; skills: string[] }[];
  editorExtensions?: Extension[];
}

export type Language = "en" | "sr";
export const LANGUAGES: Language[] = ["en", "sr"];

/** The packs a project is built from, in order: core, the template, the language. Later ones win. */
export function projectPacks(template: string | null, language: Language | undefined): Pack[] {
  return [loadPack("core"), ...(template ? [loadPack(template)] : []), ...(language === "sr" ? [loadPack("lang-sr")] : [])];
}

export type Extension = { id: string; label: string; hint?: string };

/** The VS Code extensions a project gets: the template's first, then the general ones from core. */
export function recommendedExtensions(core: Pack, template: Pack | null): Extension[] {
  const all = [...(template?.editorExtensions ?? []), ...(core.editorExtensions ?? [])];
  return all.filter((e, i) => all.findIndex((x) => x.id === e.id) === i);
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
    .map((d) => d.name)
    .filter((id) => loadPack(id).kind !== "language");
  const rank = (id: string) => (MENU_ORDER.includes(id) ? MENU_ORDER.indexOf(id) : MENU_ORDER.length);
  return ids.sort((a, b) => rank(a) - rank(b)).map(loadPack);
}

/** Lists the files under a folder as relative paths with forward slashes. */
export function listTree(root: string): string[] {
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

/**
 * The workflow files a project gets from these packs: project path → source file.
 * A later pack overrides an earlier one, so a stack pack can replace a core template.
 */
export function workflowFiles(packIds: string[]): Map<string, string> {
  const files = new Map<string, string>();
  for (const id of packIds) {
    const root = join(PACKS_DIR, id, "files");
    for (const rel of listTree(root)) files.set(rel, join(root, rel));
  }
  return new Map([...files].sort(([a], [b]) => a.localeCompare(b)));
}

export interface CopyResult {
  written: string[];
  /** Files that already existed in the project and were left alone. */
  kept: string[];
}

/**
 * Copies files into the project. With overwrite false, an existing file is kept, except the
 * files named in `sidecar`: those get the new version next to them as <name>.specpilot.md.
 */
export function copyFiles(
  files: Map<string, string>,
  target: string,
  opts: { overwrite: boolean; sidecar?: string[] },
): CopyResult {
  const result: CopyResult = { written: [], kept: [] };
  for (const [rel, from] of files) {
    let out = rel;
    if (existsSync(join(target, rel)) && !opts.overwrite) {
      if (!opts.sidecar?.includes(rel)) {
        result.kept.push(rel);
        continue;
      }
      out = rel.replace(/\.md$/, ".specpilot.md");
    }
    const to = join(target, out);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
    result.written.push(out);
  }
  return result;
}

/** Blocks Next.js writes into AGENTS.md (and `next dev` re-adds): <!-- BEGIN:nextjs-… --> … <!-- END:nextjs-… -->. */
const FRAMEWORK_BLOCK = /<!-- BEGIN:nextjs-[\w-]+ -->[\s\S]*?<!-- END:nextjs-[\w-]+ -->/g;

export function frameworkBlocks(text: string): string {
  return (text.match(FRAMEWORK_BLOCK) ?? []).join("\n\n");
}

export function withoutFrameworkBlocks(text: string): string {
  return text.replace(FRAMEWORK_BLOCK, "").trim();
}

/** Specpilot's AGENTS.md followed by the framework's blocks, as a project holds it. */
export function composeAgentsMd(ours: string, framework: string): string {
  return framework.trim() ? ours.trimEnd() + "\n\n" + framework.trim() + "\n" : ours;
}

export function sha256(content: string | Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

/**
 * The hash a file is tracked by. AGENTS.md is hashed without the framework's blocks, so
 * `next dev` rewriting them doesn't count as an edit.
 */
export function trackedHash(rel: string, content: Buffer): string {
  if (rel === "AGENTS.md") return sha256(withoutFrameworkBlocks(content.toString("utf8")) + "\n");
  return sha256(content);
}

export function hashFile(target: string, rel: string): string | null {
  const full = join(target, rel);
  return existsSync(full) ? trackedHash(rel, readFileSync(full)) : null;
}

export interface Manifest {
  specpilot: string;
  /** The template's pack (e.g. web-app), or null for a project without a template. */
  type: string | null;
  /** The language the agents talk to the owner in: "en" (missing in older projects) or "sr". */
  language?: Language;
  /** How many agents /autopilot may run at once: set at setup, changed with `update --agents`. */
  agents?: number;
  stack: string | null;
  createdAt: string;
  updatedAt?: string;
  projectOwned: string[];
  files: Record<string, string>;
}

export const MANIFEST_PATH = ".specpilot/manifest.json";

export function readManifest(target: string): Manifest | null {
  const file = join(target, MANIFEST_PATH);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Manifest) : null;
}

export function saveManifest(target: string, m: Manifest): void {
  const files = Object.fromEntries(Object.entries(m.files).sort(([a], [b]) => a.localeCompare(b)));
  mkdirSync(join(target, ".specpilot"), { recursive: true });
  writeFileSync(join(target, MANIFEST_PATH), JSON.stringify({ ...m, files }, null, 2) + "\n");
}

/** Records what Specpilot installed, so a later update can tell untouched files from edited ones. */
export function writeManifest(target: string, m: Omit<Manifest, "files">, files: string[]): void {
  const hashes: Record<string, string> = {};
  for (const rel of new Set(files)) {
    const h = hashFile(target, rel);
    if (h) hashes[rel] = h;
  }
  saveManifest(target, { ...m, files: hashes });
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

/** Replaces {{key}} in a project file; unknown keys become "—". */
export function fillTemplate(file: string, values: Record<string, string>): void {
  if (!existsSync(file)) return;
  const text = readFileSync(file, "utf8").replace(/\{\{([^}]+)\}\}/g, (_, key: string) => values[key.trim()] ?? "—");
  writeFileSync(file, text);
}
