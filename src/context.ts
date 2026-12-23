import type { Language } from "./i18n.js";
import type { Pack } from "./packs.js";

export interface Ctx {
  /** Absolute path of the project folder. */
  target: string;
  /** Folder that holds the project folder. */
  parent: string;
  /** The package name, made from the folder's name. */
  name: string;
  core: Pack;
  /** The template's pack, or null for a project without a template (core only). */
  pack: Pack | null;
  stackId: string | null;
  /** The language Loxper and the agents talk to the owner in. */
  language: Language;
  /** How many agents /autopilot may run at once (recorded in the manifest). */
  agents?: number;
  /** The owner lets Loxper install VS Code extensions (recorded in the manifest, for a template added later). */
  extensions?: boolean;
  /** Project-relative paths written from the packs, recorded in the manifest. */
  installed: string[];
  /** Non-fatal problems, listed at the end. */
  warnings: string[];
  /** AGENTS.md as the framework generated it, merged with ours. */
  frameworkAgentsMd?: string;
}

export interface Step {
  /** Shown while it runs, when it's done, and in "… failed". In Serbian a noun ("Dodavanje …"), which fits all three. */
  title: string;
  /** A required step that fails stops the run; any other step adds a warning and the run goes on. */
  required?: boolean;
  /** Returns an optional one-line detail shown after the title. */
  run(ctx: Ctx): Promise<string | void>;
}
