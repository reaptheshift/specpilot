import type { Profile } from "./detect.js";
import type { Pack } from "./packs.js";

export interface Ctx {
  /** Absolute path of the project folder. */
  target: string;
  /** Folder that holds the project folder. */
  parent: string;
  /** Folder name, used as the package name. */
  name: string;
  core: Pack;
  pack: Pack;
  stackId: string;
  /** Project-relative paths written from the packs, recorded in the manifest. */
  installed: string[];
  /** Non-fatal problems, listed at the end. */
  warnings: string[];
  /** What an existing project was found to use (adding Specpilot to an existing app). */
  profile?: Profile;
  /** AGENTS.md as the framework generated it, merged with ours. */
  frameworkAgentsMd?: string;
}

export interface Step {
  title: string;
  /** A required step that fails stops the run; any other step adds a warning and the run goes on. */
  required?: boolean;
  /** Returns an optional one-line detail shown after the title. */
  run(ctx: Ctx): Promise<string | void>;
}
