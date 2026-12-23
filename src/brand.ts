/**
 * Every name the CLI uses for itself, in one place. Loxper was called Specpilot up to 0.5.0: projects made
 * then hold `.specpilot/manifest.json`, and the CLI still recognises them (LEGACY) and moves them over on `update`.
 */
export const BRAND = "Loxper";
export const PACKAGE = "create-loxper";
/** The folder in every project that holds the manifest and the files waiting to be merged. */
export const PROJECT_DIR = ".loxper";
/** On Windows, PowerShell refuses plain `npx` (a script, npx.ps1) until scripts are allowed. `npx.cmd` runs in every terminal. */
export const NPX = process.platform === "win32" ? "npx.cmd" : "npx";
/** The run command people and agents type. */
export const RUN = `${NPX} ${PACKAGE}@latest`;

export const LEGACY = {
  brand: "Specpilot",
  package: "create-specpilot",
  dir: ".specpilot",
} as const;

/** Paths of shipped files that moved with the rename: new path → the path older versions installed it at. */
export const MOVED_PATHS: Record<string, string> = {
  "docs/agents/loxper/README.md": "docs/agents/specpilot/README.md",
};

/** Turns the update check off (the old name is still honoured). */
export function updateCheckDisabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.LOXPER_SKIP_UPDATE_CHECK || env.SPECPILOT_SKIP_UPDATE_CHECK || env.CI);
}
