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

/** The campfire's colors (assets/campfire.svg): the night sky, the gold title and one color per agent. */
export const gold = tone([217, 161, 58], 179, pc.yellow);
export const cyan = tone([111, 240, 220], 122, pc.cyan);
export const lime = tone([166, 239, 90], 155, pc.green);
export const cream = tone([246, 230, 200], 230, pc.white);
export const lavender = tone([185, 167, 217], 183, pc.magenta);
export const agentColor = {
  orchestrator: gold,
  implementer: tone([255, 154, 26], 214, pc.yellow),
  verifier: tone([31, 143, 128], 30, pc.cyan),
  qa: tone([139, 85, 201], 98, pc.magenta),
  reworker: tone([226, 68, 63], 167, pc.red),
};
/** Kept for the rest of the CLI: the accent, commands, success. */
export const violet = gold;
export const sky = cyan;
export const mint = lime;

function shortPath(dir: string): string {
  const home = homedir();
  const shown = dir === home || dir.startsWith(home + "/") ? "~" + dir.slice(home.length) : dir;
  return shown.length > 50 ? "…" + shown.slice(-49) : shown;
}

// ---- The title: SPECPILOT in big pixel letters, lit like the campfire SVG's title (light at the top). ----
const GLYPHS: Record<string, string[]> = {
  S: [" ████", "█    ", " ███ ", "    █", "████ "],
  P: ["████ ", "█   █", "████ ", "█    ", "█    "],
  E: ["█████", "█    ", "████ ", "█    ", "█████"],
  C: [" ████", "█    ", "█    ", "█    ", " ████"],
  I: ["███", " █ ", " █ ", " █ ", "███"],
  L: ["█    ", "█    ", "█    ", "█    ", "█████"],
  O: [" ███ ", "█   █", "█   █", "█   █", " ███ "],
  T: ["█████", "  █  ", "  █  ", "  █  ", "  █  "],
};
const TITLE_ROWS = [
  tone([255, 241, 168], 229, pc.yellow),
  tone([255, 224, 122], 222, pc.yellow),
  tone([255, 207, 77], 221, pc.yellow),
  tone([245, 181, 58], 215, pc.yellow),
  tone([232, 155, 44], 208, pc.yellow),
];

function titleLines(word = "SPECPILOT"): string[] {
  return TITLE_ROWS.map((paint, row) => "  " + paint(word.split("").map((ch) => GLYPHS[ch][row]).join(" ")));
}

// ---- The agents around the fire, in 8-bit blocks, each in its own color. ----
type AgentName = keyof typeof agentColor;
const AGENTS: AgentName[] = ["orchestrator", "implementer", "verifier", "qa", "reworker"];
const ANTENNA: Record<AgentName, string> = { orchestrator: "◦", implementer: "▄", verifier: "◉", qa: "●", reworker: "▄" };
const TALK: [AgentName, string][] = [
  ["orchestrator", "T004, you're up"],
  ["implementer", "Building: the board page"],
  ["verifier", "Checking AC1–AC5"],
  ["qa", "Trying 200 chars…"],
  ["reworker", "Fixing AC3"],
  ["qa", "All good ✓"],
];

function agentRows(frame: number, still: boolean): string[] {
  const fire = [
    [" ) ", "(^)", "▀▀▀"],
    [" ( ", ")^(", "▀▀▀"],
    ["  )", "(^ ", "▀▀▀"],
  ][frame % 3];
  const flame = [tone([255, 227, 107], 227, pc.yellow), tone([255, 154, 26], 214, pc.yellow), tone([224, 68, 42], 166, pc.red)];
  const logs = tone([107, 63, 34], 94, pc.red);
  const talker = TALK[Math.floor(frame / 3) % TALK.length][0];
  const cell = (agent: AgentName, row: number) => {
    const paint = agentColor[agent];
    // The one talking lights its antenna; now and then someone blinks.
    const lit = !still && agent === talker && frame % 2 === 0;
    const blink = !still && (frame + AGENTS.indexOf(agent) * 3) % 9 === 0;
    if (row === 0) return `  ${lit ? pc.bold(lime("✦")) : paint(ANTENNA[agent])}  `;
    if (row === 1) return paint("█") + cream(blink ? "- -" : "o o") + paint("█");
    return " " + paint("▀▀▀") + " ";
  };
  return [0, 1, 2].map((row) => {
    const left = AGENTS.slice(0, 2).map((a) => cell(a, row)).join("  ");
    const right = AGENTS.slice(2).map((a) => cell(a, row)).join("  ");
    const fireCell = row === 2 ? logs(fire[2]) : flame[(frame + row) % 3](fire[row]);
    return `   ${left}   ${fireCell}   ${right}`;
  });
}

function talkLine(frame: number): string {
  const [agent, line] = TALK[Math.floor(frame / 3) % TALK.length];
  return `   ${agentColor[agent](agent === "qa" ? "QA agent" : agent)}${pc.dim(":")} ${cream(line)}`;
}

function legendHint(): string {
  return `   ${pc.dim("plan with you · build in parallel · check · try to break it · fix")}`;
}

function legend(): string {
  return "   " + AGENTS.map((a) => agentColor[a](a === "qa" ? "QA agent" : a)).join(pc.dim(" · "));
}

/** The intro: the title, the agents around the fire, who's talking, and the version line. */
function introLines(frame: number, version: string, subtitle: string, still = false): string[] {
  return [
    "",
    ...titleLines(),
    "",
    ...agentRows(frame, still),
    legend(),
    still ? legendHint() : talkLine(frame),
    "",
    `  ${gold("✦")} ${pc.bold(cream(`Specpilot v${version}`))} ${pc.dim("·")} ${lavender(subtitle)}`,
    `  ${pc.dim(`cwd: ${shortPath(process.cwd())}`)}`,
  ];
}

/** Big enough and a real terminal: the full intro. Otherwise one plain line (pipes, agents, CI). */
function canDrawIntro(): boolean {
  return Boolean(process.stdout.isTTY) && depth > 0 && (process.stdout.columns ?? 80) >= 62 && !process.env.CI;
}

/**
 * Prints the intro. In an interactive terminal it plays for about 1.5 s (the fire flickers, the agents take
 * turns talking), then stays as the last frame. Never animated in pipes, CI or with --yes.
 */
export async function intro(version: string, subtitle: string, animate: boolean): Promise<void> {
  if (!canDrawIntro()) {
    console.log(`${gold("✦")} ${pc.bold(`Specpilot v${version}`)} ${pc.dim("·")} ${subtitle}`);
    return;
  }
  const frames = animate ? 14 : 1;
  const height = introLines(0, version, subtitle).length;
  const restore = () => process.stdout.write("\x1b[?25h");
  process.once("exit", restore);
  process.stdout.write("\x1b[?25l");
  for (let frame = 0; frame < frames; frame++) {
    if (frame > 0) process.stdout.write(`\x1b[${height}A`);
    process.stdout.write(introLines(frame, version, subtitle, frame === frames - 1).map((l) => `\x1b[2K${l}`).join("\n") + "\n");
    if (frame < frames - 1) await new Promise((r) => setTimeout(r, 110));
  }
  restore();
}

/** The old one-box welcome, kept for callers that print a static header. */
export function banner(version: string, subtitle: string): string {
  return `${gold("✦")} ${pc.bold("Welcome to Specpilot")} ${pc.dim(`v${version}`)}  ${subtitle}`;
}

export interface Handoff {
  /** Steps before the prompt, e.g. reviewing what was added: [what to do, command]. */
  first?: [string, string][];
  /** What to paste into Claude Code. */
  prompt: string;
  /** The `claude` command is on PATH; if not, say where to get it. */
  hasClaude: boolean;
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
  out.push(`  ${pc.dim(h.promptHint)}`);
  out.push("");
  out.push(`  Or start Claude Code with it from this terminal:`);
  out.push("");
  const cd = h.folder ? `cd ${quotePath(h.folder)} && ` : "";
  out.push(pc.bold(sky(`${cd}claude ${shellQuote(h.prompt)}`)));
  if (!h.hasClaude) {
    out.push("");
    out.push(`  ${pc.dim("The claude command isn't installed yet: get Claude Code at")} https://claude.com/claude-code`);
    out.push(`  ${pc.dim("(the VS Code extension, Claude Code for VS Code, is enough to paste the prompt there).")}`);
  }
  // One column for the descriptions; a group with a long command lines up on its own.
  const width = Math.max(...h.commands.flatMap((g) => g.items.map(([cmd]) => cmd.length)).filter((n) => n <= 30)) + 3;
  const groupWidth = (items: [string, string][]) => Math.max(width, ...items.map(([cmd]) => cmd.length + 3));
  out.push("");
  out.push(`  ${pc.dim("What you can run later, in Claude Code:")}`);
  for (const group of h.commands) {
    out.push("");
    const groupColor = { Plan: agentColor.orchestrator, Build: agentColor.implementer, Check: agentColor.verifier }[group.title] ?? cream;
    out.push(`  ${pc.bold(groupColor(group.title))}`);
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

function quotePath(path: string): string {
  return /[\s'"$`\\]/.test(path) ? shellQuote(path) : path;
}

/** Double-quoted for the shell: works in bash, zsh, PowerShell and cmd for plain text. */
function shellQuote(text: string): string {
  return `"${text.replace(/(["\\$`])/g, "\\$1")}"`;
}
