import { homedir } from "node:os";
import pc from "picocolors";
import { BRAND } from "./brand.js";
import { t } from "./i18n.js";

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

/** The factory's colors (assets/loxper.svg): the night sky, the gold title and one color per robot. */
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

// ---- The title: LOXPER in big pixel letters, lit like the README picture's title (light at the top). ----
export const GLYPHS: Record<string, string[]> = {
  X: ["█   █", " █ █ ", "  █  ", " █ █ ", "█   █"],
  R: ["████ ", "█   █", "████ ", "█  █ ", "█   █"],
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

export function titleLines(word = BRAND.toUpperCase()): string[] {
  return TITLE_ROWS.map((paint, row) => "  " + paint(word.split("").map((ch) => GLYPHS[ch][row]).join(" ")));
}

// ---- The crew, in 8-bit blocks, each in its own color: Sveta in the middle, two robots on each side. ----
type AgentName = keyof typeof agentColor;
/** Left to right, as they stand. */
const AGENTS: AgentName[] = ["implementer", "verifier", "orchestrator", "qa", "reworker"];
/** The five robots of the Loxper factory, by the job they do. */
export const CREW_NAMES: Record<AgentName, string> = { orchestrator: "Sveta", implementer: "Rade", verifier: "Toma", qa: "Vida", reworker: "Spasa" };
/** Each robot's job in one word, as wide as the robot at most: 5 letters, and 7 under Sveta. */
export const crewJobs = (): Record<AgentName, string> => ({
  orchestrator: t("plan", "planira"),
  implementer: t("build", "gradi"),
  verifier: t("check", "gleda"),
  qa: t("break", "lomi"),
  reworker: t("fix", "krpi"),
});
const ANTENNA: Record<AgentName, string> = { orchestrator: "◦", implementer: "▄", verifier: "◉", qa: "●", reworker: "▄" };
const talk = (): [AgentName, string][] => [
  ["orchestrator", t("Rade, T004 is yours.", "Rade, T004 je tvoj.")],
  ["implementer", t("On it. Board page.", "Krećem. Stranica sa tablom.")],
  ["verifier", t("Show me. AC1 to AC5.", "Pokaži. AC1 do AC5.")],
  ["qa", t("Ooh. What if it's 200 characters?", "Uuu. A šta ako ima 200 slova?")],
  ["reworker", t("Let's have a look. AC3, only AC3.", "Da pogledamo. AC3, samo AC3.")],
  ["orchestrator", t("Mir. Everything landed.", "Mir. Sve je na svom mestu.")],
];

/** One line of the crew. Sveta is 7 columns wide and the others 5, so with the gaps it's as wide as the title. */
function crewRow(cell: (agent: AgentName) => string): string {
  return "  " + AGENTS.map(cell).join("  ");
}

/** A word directly under its robot: 5 columns, centered under Sveta's 7 (which a longer word fills). */
function under(agent: AgentName, word: string, paint: (s: string) => string): string {
  if (agent === "orchestrator" && word.length > 5) return paint(word.padEnd(7));
  const text = paint(word.padEnd(5));
  return agent === "orchestrator" ? ` ${text} ` : text;
}

function agentRows(frame: number, still: boolean): string[] {
  const lines = talk();
  const talker = lines[Math.floor(frame / 3) % lines.length][0];
  const draw = (agent: AgentName): string[] => {
    const paint = agentColor[agent];
    // The one talking lights its antenna; now and then someone blinks.
    const lit = !still && agent === talker && frame % 2 === 0;
    const blink = !still && (frame + AGENTS.indexOf(agent) * 3) % 9 === 0;
    const antenna = lit ? pc.bold(lime("✦")) : paint(ANTENNA[agent]);
    const eyes = cream(blink ? "- -" : "o o");
    if (agent === "orchestrator") {
      // Bigger than the others, and floating: the last row is the shadow on the floor.
      return [`   ${antenna}   `, ` ${paint("▄▄▄▄▄")} `, `${paint("█")} ${eyes} ${paint("█")}`, ` ${paint("▀▀▀▀▀")} `, `  ${pc.dim(paint("───"))}  `];
    }
    return ["     ", "     ", `  ${antenna}  `, paint("█") + eyes + paint("█"), ` ${paint("▀▀▀")} `];
  };
  const robots = Object.fromEntries(AGENTS.map((a) => [a, draw(a)])) as Record<AgentName, string[]>;
  return [0, 1, 2, 3, 4].map((row) => crewRow((a) => robots[a][row]));
}

function talkLine(frame: number): string {
  const lines = talk();
  const [agent, line] = lines[Math.floor(frame / 3) % lines.length];
  return `  ${agentColor[agent](CREW_NAMES[agent])}${pc.dim(":")} ${cream(line)}`;
}

/** Each job directly under its robot's name. */
function jobsLine(): string {
  const jobs = crewJobs();
  return crewRow((a) => under(a, jobs[a], pc.dim));
}

/** Each name directly under its robot. */
function legend(): string {
  return crewRow((a) => under(a, CREW_NAMES[a], agentColor[a]));
}

/** The intro: the title, the crew, who's talking, and the version line. */
function introLines(frame: number, version: string, subtitle: string, still = false): string[] {
  return [
    "",
    ...titleLines(),
    "",
    ...agentRows(frame, still),
    legend(),
    still ? jobsLine() : talkLine(frame),
    "",
    `  ${gold("✦")} ${pc.bold(cream(`${BRAND} v${version}`))} ${pc.dim("·")} ${lavender(subtitle)}`,
    `  ${pc.dim(`cwd: ${shortPath(process.cwd())}`)}`,
  ];
}

/** Big enough and a real terminal: the full intro. Otherwise one plain line (pipes, agents, CI). */
function canDrawIntro(): boolean {
  return Boolean(process.stdout.isTTY) && depth > 0 && (process.stdout.columns ?? 80) >= 62 && !process.env.CI;
}

/**
 * Prints the intro. In an interactive terminal it plays for about 1.5 s (the robots blink and take
 * turns talking), then stays as the last frame. Never animated in pipes, CI or with --yes.
 */
export async function intro(version: string, subtitle: string, animate: boolean): Promise<void> {
  if (!canDrawIntro()) {
    console.log(`${gold("✦")} ${pc.bold(`${BRAND} v${version}`)} ${pc.dim("·")} ${subtitle}`);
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

/** One line of a summary: the label in its own column, then the value. */
export function row(label: string, value: string, paint: (s: string) => string = pc.dim): string {
  return paint(label) + " ".repeat(Math.max(1, 12 - label.length)) + value;
}

/** Commands to run later, under one title, in the color of the robot that does that work. */
export interface CommandGroup {
  title: string;
  agent?: AgentName;
  items: [string, string][];
}

export interface Handoff {
  /** Steps before the prompt, e.g. reviewing what was added: [what to do, command]. */
  first?: [string, string][];
  /** What to paste into Claude Code. */
  prompt: string;
  /** The `claude` command as this terminal starts it, or null when it isn't installed (then say where to get it). */
  claude: string | null;
  /** One line on what the prompt starts. */
  promptHint: string;
  /** The folder to `cd` into for the terminal command, or null when it's the current one. */
  folder: string | null;
  /** More commands, by where they run. */
  commands: CommandGroup[];
  guide: string;
}

/**
 * What to do next, printed after the run. Anything meant to be copied (the prompt, the terminal
 * command) starts at the first column with nothing around it, so a copy takes exactly that text.
 */
export function printHandoff(h: Handoff): void {
  const out: string[] = [];
  out.push(`  ${pc.bold(t("Next", "Dalje"))}`);
  out.push("");
  const steps: string[] = [
    ...(h.first ?? []).map(([what, cmd]) => `${what}: ${sky(cmd)}`),
    t("Open the project in VS Code and start Claude Code there", "Otvori projekat u VS Code-u i tamo pokreni Claude Code"),
    t("Paste this prompt into Claude Code:", "Nalepi ovaj prompt u Claude Code:"),
  ];
  steps.forEach((text, i) => out.push(`  ${violet(`${i + 1}.`)} ${text}`));
  out.push("");
  out.push(pc.bold(violet(h.prompt)));
  out.push("");
  out.push(`  ${pc.dim(h.promptHint)}`);
  out.push("");
  out.push(`  ${t("Or start Claude Code with it from this terminal:", "Ili pokreni Claude Code sa njim iz ovog terminala:")}`);
  out.push("");
  const start = `${h.claude ?? "claude"} ${shellQuote(h.prompt)}`;
  const cd = h.folder ? `cd ${quotePath(h.folder)}` : null;
  // Windows PowerShell has no `&&`: two lines there.
  if (cd && process.platform === "win32") out.push(pc.bold(sky(cd)), pc.bold(sky(start)));
  else out.push(pc.bold(sky(cd ? `${cd} && ${start}` : start)));
  if (!h.claude) {
    out.push("");
    out.push(`  ${pc.dim(t("The claude command isn't installed yet: get Claude Code at", "Komanda claude još nije instalirana: preuzmi Claude Code sa"))} https://claude.com/claude-code`);
    out.push(`  ${pc.dim(t("(the VS Code extension, Claude Code for VS Code, is enough to paste the prompt there).", "(dovoljna je i VS Code ekstenzija Claude Code for VS Code: prompt nalepiš tamo)."))}`);
  }
  // One column for the descriptions; a group with a long command lines up on its own.
  const width = Math.max(...h.commands.flatMap((g) => g.items.map(([cmd]) => cmd.length)).filter((n) => n <= 30)) + 3;
  const groupWidth = (items: [string, string][]) => Math.max(width, ...items.map(([cmd]) => cmd.length + 3));
  out.push("");
  out.push(`  ${pc.dim(t("What you can run later, in Claude Code:", "Šta kasnije možeš da pokreneš u Claude Code-u:"))}`);
  for (const group of h.commands) {
    out.push("");
    const groupColor = group.agent ? agentColor[group.agent] : cream;
    out.push(`  ${pc.bold(groupColor(group.title))}`);
    const w = groupWidth(group.items);
    for (const [cmd, what] of group.items) out.push(`    ${sky(cmd.padEnd(w))}${pc.dim(what)}`);
  }
  out.push("");
  out.push(`  ${pc.dim(t("How the workflow runs:", "Kako workflow radi:"))} ${h.guide}`);
  out.push("");
  out.push(`  ${violet("✦")} ${pc.bold(t("Happy building!", "Srećna gradnja!"))}`);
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
