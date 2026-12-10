import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import pc from "picocolors";

/** How many colors the terminal shows: 24-bit, 256, the basic 16, or none (piped, NO_COLOR). */
const depth = !pc.isColorSupported
  ? 0
  : /truecolor|24bit/i.test(process.env.COLORTERM ?? "")
    ? 24
    : /256/.test(process.env.TERM ?? "")
      ? 8
      : 4;

function tone(rgb: [number, number, number], ansi256: number, basic: (s: string) => string) {
  return (s: string) =>
    depth === 24 ? `\x1b[38;2;${rgb.join(";")}m${s}\x1b[39m` : depth === 8 ? `\x1b[38;5;${ansi256}m${s}\x1b[39m` : depth === 4 ? basic(s) : s;
}

/** Specpilot's colors, the same as the README banner (assets/banner.svg). */
export const violet = tone([167, 139, 250], 141, pc.magenta);
export const sky = tone([125, 211, 252], 117, pc.cyan);
export const mint = tone([52, 211, 153], 79, pc.green);

const visibleLength = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "").length;
const pad = (s: string, width: number) => s + " ".repeat(Math.max(0, width - visibleLength(s)));

function shortPath(dir: string): string {
  const home = homedir();
  const shown = dir === home || dir.startsWith(home + "/") ? "~" + dir.slice(home.length) : dir;
  return shown.length > 50 ? "…" + shown.slice(-49) : shown;
}

/** The welcome box at the top of every run. */
export function banner(version: string, subtitle: string): string {
  const lines = [
    `${violet("✦")} ${pc.bold("Welcome to Specpilot")} ${pc.dim(`v${version}`)}`,
    "",
    `  ${subtitle}`,
    `  ${pc.dim(`cwd: ${shortPath(process.cwd())}`)}`,
  ];
  const width = Math.max(48, ...lines.map(visibleLength)) + 2;
  return [
    violet(`╭${"─".repeat(width)}╮`),
    ...lines.map((l) => `${violet("│")} ${pad(l, width - 2)} ${violet("│")}`),
    violet(`╰${"─".repeat(width)}╯`),
  ].join("\n");
}

export interface Handoff {
  /** Steps before the prompt, e.g. reviewing what was added: [what to do, command]. */
  first?: [string, string][];
  /** What to paste into Claude Code. */
  prompt: string;
  /** The prompt is already on the clipboard. */
  copied: boolean;
  /** One line on what the prompt starts. */
  promptHint: string;
  /** The folder to `cd` into for the terminal command, or null when it's the current one. */
  folder: string | null;
  /** More commands, by where they run. */
  commands: { title: string; items: [string, string][] }[];
  guide: string;
}

/**
 * What to do next, printed after the run. Anything meant to be copied (the prompt, the terminal
 * command) starts at the first column with nothing around it, so a copy takes exactly that text.
 */
export function printHandoff(h: Handoff): void {
  const out: string[] = [];
  out.push(`  ${pc.bold("Next")}`);
  out.push("");
  const steps: string[] = [
    ...(h.first ?? []).map(([what, cmd]) => `${what}: ${sky(cmd)}`),
    "Open the project in VS Code and start Claude Code there",
    "Paste this prompt into Claude Code:",
  ];
  steps.forEach((text, i) => out.push(`  ${violet(`${i + 1}.`)} ${text}`));
  out.push("");
  out.push(pc.bold(violet(h.prompt)));
  out.push("");
  if (h.copied) out.push(`  ${mint("✓")} ${pc.dim("Already copied to your clipboard: paste it with")} ${pasteKeys()}${pc.dim(".")}`);
  out.push(`  ${pc.dim(h.promptHint)}`);
  out.push("");
  out.push(`  Or start Claude Code with it from this terminal:`);
  out.push("");
  const cd = h.folder ? `cd ${quotePath(h.folder)} && ` : "";
  out.push(pc.bold(sky(`${cd}claude ${shellQuote(h.prompt)}`)));
  // One column for the descriptions; a group with a long command lines up on its own.
  const width = Math.max(...h.commands.flatMap((g) => g.items.map(([cmd]) => cmd.length)).filter((n) => n <= 30)) + 3;
  const groupWidth = (items: [string, string][]) => Math.max(width, ...items.map(([cmd]) => cmd.length + 3));
  out.push("");
  out.push(`  ${pc.dim("What you can run later, in Claude Code:")}`);
  for (const group of h.commands) {
    out.push("");
    out.push(`  ${pc.bold(group.title)}`);
    const w = groupWidth(group.items);
    for (const [cmd, what] of group.items) out.push(`    ${sky(cmd.padEnd(w))}${pc.dim(what)}`);
  }
  out.push("");
  out.push(`  ${pc.dim("How the workflow runs:")} ${h.guide}`);
  out.push("");
  out.push(`  ${violet("✦")} ${pc.bold("Happy building!")}`);
  out.push("");
  console.log(out.join("\n"));
}

/** Windows' Linux layer: Linux to Node, but a Windows terminal and clipboard. */
const isWSL = process.platform === "linux" && Boolean(process.env.WSL_DISTRO_NAME || process.env.WSL_INTEROP);

/** The paste shortcut on this system. Linux terminals paste with Ctrl+Shift+V; Ctrl+V works in VS Code's Claude Code panel. */
export function pasteKeys(): string {
  if (process.platform === "darwin") return "⌘V";
  if (process.platform === "win32" || isWSL) return "Ctrl+V";
  return "Ctrl+Shift+V in a terminal (Ctrl+V in VS Code's Claude Code panel)";
}

/** Puts text on the system clipboard. Returns false where no clipboard tool is available. */
export function copyToClipboard(text: string): boolean {
  const tools: [string, string[]][] =
    process.platform === "darwin"
      ? [["pbcopy", []]]
      : process.platform === "win32"
        ? [["clip", []]]
        : [...(isWSL ? ([["clip.exe", []]] as [string, string[]][]) : []), ["wl-copy", []], ["xclip", ["-selection", "clipboard"]], ["xsel", ["--clipboard", "--input"]]];
  for (const [cmd, args] of tools) {
    const res = spawnSync(cmd, args, { input: text, stdio: ["pipe", "ignore", "ignore"], timeout: 2000 });
    if (res.status === 0) return true;
  }
  return false;
}

function quotePath(path: string): string {
  return /[\s'"$`\\]/.test(path) ? shellQuote(path) : path;
}

/** Double-quoted for the shell: works in bash, zsh, PowerShell and cmd for plain text. */
function shellQuote(text: string): string {
  return `"${text.replace(/(["\\$`])/g, "\\$1")}"`;
}
