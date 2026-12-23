#!/usr/bin/env node
import * as p from "@clack/prompts";
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import pc from "picocolors";
import type { Ctx, Step } from "./context.js";
import { findVSCode } from "./editors.js";
import { BRAND, LEGACY, NPX, PACKAGE, PROJECT_DIR, RUN } from "./brand.js";
import { files, hintOf, labelOf, language, LANGUAGES, noun, setLanguage, t, type Language } from "./i18n.js";
import { confirm, multiselect, select } from "./prompts.js";
import {
  ensureGitignore,
  findProject,
  hashFile,
  hasStarter,
  LEGACY_MANIFEST_PATH,
  loadPack,
  loadProjectTypes,
  packageName,
  MANIFEST_PATH,
  PACKAGE_ROOT,
  PACKS_DIR,
  patchLegacyManifest,
  projectPacks,
  readManifest,
  recommendedExtensions,
  saveManifest,
  trackedHash,
  type Manifest,
  type Pack,
  type Stack,
} from "./packs.js";
import { DEFAULT_DIR, defaultStack, questionsForAgents, stackOptions, templateMenu } from "./questions.js";
import { AGENT_PROFILES, DEFAULT_AGENTS, machineEstimate, MAX_AGENTS, parseAgents } from "./agents.js";
import { applyRemove, planRemove } from "./remove.js";
import { commandLine, run, saveTranscript, tail, tryRunSync, which } from "./run.js";
import { intro, mint, printHandoff, row, sky, violet, type CommandGroup } from "./ui.js";
import {
  checksStep,
  commitStep,
  extensionsStep,
  manifestStep,
  mcpStep,
  skillsStep,
  stackDocsStep,
  stackModule,
  workflowStep,
} from "./steps.js";
import { applyUpdate, hasChanges, INCOMING_DIR, migrateLegacy, planUpdate, scanLegacy } from "./update.js";
import { installVendorSkills, outdatedVendorSkills } from "./vendor-skills.js";
import { compareVersions, latestVersion } from "./version.js";

const VERSION: string = JSON.parse(readFileSync(join(PACKAGE_ROOT, "package.json"), "utf8")).version;

const HELP = `
${violet("✦")} ${pc.bold("Loxper")} ${pc.dim(`v${VERSION}`)}: set up a project for spec-driven agentic development in Claude Code.

${violet("Usage")}
  ${sky(`${RUN}`)}                    asks you everything
  ${sky(`${RUN} <directory>`)} [options]
  ${sky(`${RUN} .`)}                  add Loxper to the existing project you're in
  ${sky(`${RUN} setup`)} [directory]  build the web app template's starter app (/plan-project
                                                 runs it once you approve the plan)
  ${sky(`${RUN} update`)} [directory] take this version's workflow into a project
  ${sky(`${RUN} remove`)} [directory] take Loxper out of a project (your code stays)

${violet("Options")}
  --language <en|sr>     the language Loxper and the agents talk to you in: en (default) | sr (Serbian).
                         A project keeps the one it was set up with
  --extensions <list>    VS Code extensions to install: all (default) | none | comma-separated ids
  --agents <n>           how many agents may build at once: light (4) | normal (10, default) | high (20)
                         | max (30) | a number up to 50. With update: change it in a project
  --idea <text>          a sentence about your project, put into the /plan-project prompt it prints
  --no-git               don't create a git repository or the first commit (git isn't needed then)
  -y, --yes              don't ask: use the flags and the defaults (for agents and scripts)
  --questions            print the questions as JSON, for an agent that asks them itself
  -v, --version          print the version
  -h, --help             print this help

${violet("Advanced: choose the template yourself")}
  You don't have to: /plan-project talks your project through first, then recommends a template
  or none, and you decide. If you already know what you're building:
  --type <id>            start from a template: web-app | website (mobile-app is coming soon).
                         With update: change the template of a project that has no app yet
  --stack <id>           the template's stack: nextjs-supabase for web-app, astro-or-nextjs for
                         website (the only one each has, so you can leave it out)
  --no-template          no template (the default). With update: drop the template from a project
                         that has no app yet

${violet("Setup, update and remove options")}
  --dry-run              show what would change, change nothing (update, remove)
  --force                go ahead with uncommitted changes or without git (setup, update, or
                         adding to an existing project)

${violet("Examples, without prompts")}
  ${sky(`${RUN} my-project --yes`)}
  ${sky(`${RUN} my-site --type website --yes`)}      (you already know it's a website)
  ${sky(`${RUN} . --extensions none --yes`)}         (in an existing project)

Loxper sets the project up and stops. It then shows the prompt to paste into Claude Code.
Nothing is built before you approve the plan: the technology, the template and the layout come from it.
`;

/** The commit setup makes. Projects set up before the rename have "Starter app from Loxper". */
const STARTER_COMMIT = `Starter app from ${BRAND}`;

const IGNORABLE = new Set([".DS_Store", "Thumbs.db", ".git"]);

type TargetState = { kind: "new" } | { kind: "existing" } | { kind: "invalid"; reason: string };

function inspectTarget(target: string): TargetState {
  const root = PACKAGE_ROOT.replace(/[\\/]$/, "");
  if (target === root || target.startsWith(root + sep)) {
    return { kind: "invalid", reason: t("That's inside Loxper's own folder. Create your project somewhere else.", "To je unutar Loxperovog foldera. Napravi projekat na drugom mestu.") };
  }
  if (!existsSync(target)) return { kind: "new" };
  if (!statSync(target).isDirectory()) return { kind: "invalid", reason: t(`${target} is a file, not a folder.`, `${target} je fajl, a ne folder.`) };
  if (existsSync(join(target, MANIFEST_PATH))) {
    return {
      kind: "invalid",
      reason: t(
        `That's already a ${BRAND} project. To take a newer workflow into it, run: ${RUN} update`,
        `To je već ${BRAND} projekat. Da dobije noviji workflow, pokreni: ${RUN} update`,
      ),
    };
  }
  if (existsSync(join(target, LEGACY_MANIFEST_PATH))) {
    return {
      kind: "invalid",
      reason: t(
        `That's a ${LEGACY.brand} project (${BRAND}'s earlier name). To bring it up to date, run: ${RUN} update`,
        `To je ${LEGACY.brand} projekat (tako se ${BRAND} ranije zvao). Da bude aktuelan, pokreni: ${RUN} update`,
      ),
    };
  }
  if (existsSync(join(target, ".claude/commands/plan-project.md"))) {
    return {
      kind: "invalid",
      reason: t(
        `${BRAND}'s setup didn't finish here: the workflow files are there, but not ${MANIFEST_PATH}. ` +
          "If it was a new project, delete the folder and run this again. If it's your existing project, " +
          "`git status` shows what was added: undo that (git stash -u, or git clean), then run this again.",
        `${BRAND} ovde nije završio postavljanje: fajlovi workflow-a su tu, ali nema ${MANIFEST_PATH}. ` +
          "Ako je projekat bio nov, obriši folder i pokreni ovo ponovo. Ako je to tvoj postojeći projekat, " +
          "`git status` pokazuje šta je dodato: poništi to (git stash -u ili git clean), pa pokreni ovo ponovo.",
      ),
    };
  }
  const entries = readdirSync(target).filter((e) => !IGNORABLE.has(e));
  return entries.length === 0 ? { kind: "new" } : { kind: "existing" };
}

/** The git repository that would contain the target, if any. */
function enclosingRepo(target: string): string | null {
  let dir = target;
  while (!existsSync(dir)) dir = dirname(dir);
  return tryRunSync("git", ["rev-parse", "--show-toplevel"], dir);
}

function fail(message: string): never {
  p.cancel(message);
  process.exit(1);
}

const nothingCreated = () => t("Cancelled. Nothing was created.", "Prekinuto. Ništa nije napravljeno.");
const cancelledUnchanged = () => t("Cancelled. Nothing changed.", "Prekinuto. Ništa nije promenjeno.");
const nothingChanged = () => t("Nothing changed.", "Ništa nije promenjeno.");
const dryRunDone = () => t("Dry run: nothing changed.", "Proba: ništa nije promenjeno.");
const goOnAnyway = () => t("Go on anyway?", "Da ipak nastavim?");
const orForce = () => t("(Or pass --force.)", "(Ili dodaj --force.)");
const orBringOver = () => t(`or bring the project over to ${BRAND} first: ${RUN} update`, `ili prvo prebaci projekat na ${BRAND}: ${RUN} update`);
const newerThanThis = (manifest: Manifest) =>
  t(
    `This project uses ${BRAND} ${manifest.loxper}, newer than the one running (${VERSION}). Run:`,
    `Ovaj projekat koristi ${BRAND} ${manifest.loxper}, noviji od ovog koji je pokrenut (${VERSION}). Pokreni:`,
  );
const mergeIncoming = () => `${INCOMING_DIR}/   ${t("merge each file into yours, then delete the folder", "spoji svaki fajl sa svojim, pa obriši folder")}`;
/** Up to eight paths, one on each line, and how many more there are. */
const listed = (paths: string[], max = 8) =>
  paths.slice(0, max).map((f) => `  ${f}`).join("\n") + (paths.length > max ? `\n  ${t(`… and ${paths.length - max} more`, `… i još ${paths.length - max}`)}` : "");
const nextSteps = () => t("Next steps", "Sledeći koraci");
const done = () => mint(t("Done.", "Gotovo."));
/** A template by name, as Serbian puts it in a sentence: „Veb sajt”. */
const quoted = (pack: Pack) => t(labelOf(pack), `„${labelOf(pack)}”`);

async function ask<T>(prompt: Promise<T>, onCancel = nothingCreated()): Promise<Exclude<T, symbol>> {
  const value = await prompt;
  if (p.isCancel(value)) {
    p.cancel(onCancel);
    process.exit(0);
  }
  return value as Exclude<T, symbol>;
}

/**
 * Runs the steps in order. `cleanup`, for a new project, takes away what the run made when a required
 * step fails or the user presses Ctrl+C, so a half-made folder never looks like an existing project.
 */
let interrupted = false;

function stopAfterInterrupt(cleanup?: () => void): never {
  cleanup?.();
  p.cancel(
    cleanup
      ? t("Stopped. What was created so far is removed.", "Zaustavljeno. Obrisano je sve što je do sada napravljeno.")
      : t("Stopped.", "Zaustavljeno."),
  );
  process.exit(130);
}

async function runSteps(ctx: Ctx, steps: Step[], interactive: boolean, cleanup?: () => void): Promise<void> {
  const onInterrupt = () => {
    interrupted = true;
    // Give the installers that got the same Ctrl+C a moment to stop writing.
    setTimeout(() => stopAfterInterrupt(cleanup), 500);
  };
  process.once("SIGINT", onInterrupt);
  try {
    await runEach(ctx, steps, interactive, cleanup);
  } finally {
    process.off("SIGINT", onInterrupt);
  }
}

async function runEach(ctx: Ctx, steps: Step[], interactive: boolean, cleanup?: () => void): Promise<void> {
  for (const step of steps) {
    const spin = interactive ? p.spinner() : null;
    if (spin) spin.start(step.title);
    else p.log.step(`${step.title}…`);
    try {
      const detail = await step.run(ctx);
      const msg = detail ? `${step.title} ${pc.dim(`(${detail})`)}` : step.title;
      if (spin) spin.stop(msg);
      else p.log.success(msg);
    } catch (e: any) {
      // The step failed because Ctrl+C stopped its installer too: that's a stop, not an error.
      if (interrupted) {
        spin?.clear();
        await new Promise((r) => setTimeout(r, 500));
        stopAfterInterrupt(cleanup);
      }
      const output = e?.output ? `\n${pc.dim(tail(e.output))}` : "";
      const failed = t(`${step.title}: failed`, `${step.title}: nije uspelo`);
      const why = t(`${step.title} failed: ${e?.message ?? e}${output}`, `${step.title} nije uspelo: ${e?.message ?? e}${output}`);
      if (spin) spin.error(failed);
      if (step.required) {
        const log = saveTranscript();
        cleanup?.();
        const undone = cleanup
          ? t(
              "\nWhat was created so far is removed: fix the problem, then run this again.",
              "\nObrisano je sve što je do sada napravljeno: reši problem, pa pokreni ovo ponovo.",
            )
          : "";
        fail(`${why}${undone}\n\n${t("Full log:", "Ceo zapis:")} ${log}`);
      }
      if (!spin) p.log.warn(failed);
      ctx.warnings.push(why);
    }
  }
}

/** Node always; pnpm only for a template, which installs packages with it (offered through Corepack). */
async function checkTools(template: boolean, interactive: boolean): Promise<{ hasGit: boolean }> {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 20 || (major === 20 && minor < 12)) {
    fail(t(`Loxper needs Node.js 20.12 or newer (you have ${process.versions.node}).`, `Loxperu treba Node.js 20.12 ili noviji (ti imaš ${process.versions.node}).`));
  }
  if (template && !which("pnpm")) await offerPnpm(interactive);
  return { hasGit: Boolean(which("git")) };
}

/** git works here: `git --version` runs (on a Mac, /usr/bin/git can exist without working). */
function gitWorks(): boolean {
  return tryRunSync("git", ["--version"], process.cwd()) !== null;
}

/** How to get git on this system: a command Loxper can run for you, and what to do by hand. */
function gitInstall(): { command?: string[]; label?: string; manual: string } {
  if (process.platform === "win32") {
    const manual = t(
      "Install Git for Windows from https://git-scm.com/downloads/win, then open a new terminal and run this again.",
      "Instaliraj Git for Windows sa https://git-scm.com/downloads/win, pa otvori nov terminal i pokreni ovo ponovo.",
    );
    // winget is an app alias that a file check can miss: ask it for its version instead.
    return tryRunSync("winget", ["--version"], process.cwd()) !== null
      ? { command: ["winget", "install", "--id", "Git.Git", "-e", "--source", "winget", "--accept-package-agreements", "--accept-source-agreements"], label: t("Git for Windows now with winget", "Git for Windows preko winget-a"), manual }
      : { manual };
  }
  if (process.platform === "darwin") {
    const manual = t(
      "Install it with `xcode-select --install` (Apple's command line tools include git) or `brew install git`, then run this again.",
      "Instaliraj ga sa `xcode-select --install` (git stiže uz Apple-ove alate za terminal) ili `brew install git`, pa pokreni ovo ponovo.",
    );
    return which("brew") ? { command: ["brew", "install", "git"], label: t("git now with Homebrew", "git preko Homebrew-a"), manual } : { manual };
  }
  return {
    manual: t(
      "Install it with your package manager (for example `sudo apt install git` or `sudo dnf install git`), then run this again.",
      "Instaliraj ga preko svog paket menadžera (na primer `sudo apt install git` ili `sudo dnf install git`), pa pokreni ovo ponovo.",
    ),
  };
}

/**
 * Git comes first: the agents commit every finished task, and adding, updating or removing Loxper is
 * reviewed with git. Checked right after the language, with an install offered where one command does it.
 */
async function ensureGit(interactive: boolean): Promise<void> {
  if (gitWorks()) return;
  const why = t(
    "git isn't installed. Loxper needs it: the agents commit every finished task, and you review what Loxper adds or changes with it.",
    "git nije instaliran, a Loxperu treba: agenti prave commit posle svakog završenog zadatka, a ti kroz git pregledaš šta Loxper dodaje ili menja.",
  );
  const how = gitInstall();
  if (!interactive || !how.command) fail(`${why}\n${how.manual}`);
  const go = await ask(confirm({ message: `${why}\n  ${t(`Install ${how.label}?`, `Da instaliram ${how.label}?`)} ${pc.dim(`(${how.command.join(" ")})`)}` }));
  if (!go) fail(how.manual);
  // The installer shows its own progress (and on Windows may ask for permission).
  const line = commandLine(how.command[0], how.command.slice(1));
  const res = spawnSync(line.file, line.args, { stdio: "inherit", shell: line.shell });
  if (res.status !== 0) fail(`${t("Installing git didn't work.", "Instalacija git-a nije uspela.")} ${how.manual}`);
  // A new install isn't on this terminal's PATH yet: add Git for Windows' usual folder for this run.
  const gitCmd = join(process.env.ProgramFiles ?? "C:\\Program Files", "Git", "cmd");
  if (process.platform === "win32" && existsSync(gitCmd)) process.env.PATH = `${gitCmd};${process.env.PATH ?? ""}`;
  if (!gitWorks()) {
    fail(
      t(
        "git is installed, but this terminal can't see it yet. Open a new terminal and run this again.",
        "git je instaliran, ali ga ovaj terminal još ne vidi. Otvori nov terminal i pokreni ovo ponovo.",
      ),
    );
  }
  p.log.success(t("git is installed.", "git je instaliran."));
}

async function offerPnpm(interactive: boolean): Promise<void> {
  // Windows: Corepack writes into Program Files, which needs an administrator, and plain `npm` is a script PowerShell refuses.
  const windows = process.platform === "win32";
  const npm = windows ? "npm.cmd" : "npm";
  const manual = t(
    `Install it with \`${npm} install -g pnpm\`${windows ? "" : " (or `corepack enable pnpm`)"}, then run this again.`,
    `Instaliraj ga sa \`${npm} install -g pnpm\`${windows ? "" : " (ili `corepack enable pnpm`)"}, pa pokreni ovo ponovo.`,
  );
  const missing = t("The template uses pnpm, and it isn't installed.", "Šablon koristi pnpm, a on nije instaliran.");
  const command = !windows && which("corepack") ? ["corepack", "enable", "pnpm"] : which("npm") ? ["npm", "install", "-g", "pnpm"] : null;
  if (!interactive || !command) fail(`${missing} ${manual}`);
  const go = await ask(confirm({ message: `${missing} ${t("Install it now?", "Da ga instaliram sada?")} ${pc.dim(`(${command.join(" ")})`)}` }));
  if (!go) fail(manual);
  try {
    await run(command[0], command.slice(1), { cwd: process.cwd() });
  } catch (e: any) {
    fail(`${command.join(" ")} ${t("didn't work", "nije uspelo")}${e?.output ? `:\n${pc.dim(tail(e.output, 5))}` : "."}\n${manual}`);
  }
  if (!which("pnpm")) fail(`${t("pnpm still isn't on your PATH. Open a new terminal and run this again.", "pnpm i dalje nije na PATH-u. Otvori nov terminal i pokreni ovo ponovo.")} ${manual}`);
  // Corepack would otherwise ask before downloading pnpm the first time a command runs.
  process.env.COREPACK_ENABLE_DOWNLOAD_PROMPT ??= "0";
  p.log.success(t("pnpm is installed.", "pnpm je instaliran."));
}

/**
 * The language Loxper and the agents talk to the owner in. It's the first question, asked in both languages, and
 * everything after it is in the chosen one.
 */
async function chooseLanguage(): Promise<void> {
  const chosen = await ask(
    select<Language>({
      message: "Which language should we talk to you in? · Na kom jeziku da pričamo s tobom?",
      options: [
        { value: "en", label: "English", hint: "Loxper and the agents; code and docs are in English either way" },
        { value: "sr", label: "Srpski", hint: "Loxper i agenti; kod i dokumenti su svakako na engleskom" },
      ],
      initialValue: "en",
    }),
  );
  setLanguage(chosen);
}

/** The language known without asking: the one the project was set up with, or --language. */
function knownLanguage(args: Args, command: string, dirArg: string | undefined): Language | null {
  if (command !== "create") {
    try {
      const saved = findProject(resolve(dirArg ?? "."))?.manifest.language;
      if (saved && LANGUAGES.includes(saved)) return saved;
    } catch {
      // An unreadable manifest: the command itself says what's wrong with it.
    }
  }
  return (args.language as Language | undefined) ?? null;
}

type Template = { pack: Pack; stack: Stack } | null;

/**
 * The template named with --type or --stack, or none. Nobody is asked: a project starts without one, /plan-project
 * recommends one once it knows what's being built, and the last screen has it under Advanced.
 */
function templateFromFlags(args: Args): Template {
  const picked = Boolean(args.type || args.stack);
  if (args["no-template"] && picked) fail(t("Use either --no-template or --type/--stack, not both.", "Izaberi ili --no-template ili --type/--stack, ne oboje."));
  if (!picked) return null;
  const types = loadProjectTypes();
  const available = types.filter((x) => x.status === "available");
  const pack = args.type ? types.find((x) => x.id === args.type) : (available.find((x) => x.stacks?.some((s) => s.id === args.stack)) ?? available[0]);
  const ids = available.map((x) => x.id).join(", ");
  if (!pack) fail(t(`Unknown type "${args.type}". Available: ${ids}.`, `Nepoznat tip "${args.type}". Postoje: ${ids}.`));
  if (pack.status !== "available") {
    const today = available.map(labelOf).join(", ");
    fail(t(`${pack.label} is coming soon. Today Loxper's templates build: ${today}.`, `${labelOf(pack)}: stiže uskoro. Šabloni koje Loxper danas ima: ${today}.`));
  }
  const stackId = args.stack ?? defaultStack(pack)!;
  const stack = pack.stacks?.find((s) => s.id === stackId);
  if (!stack || stack.status !== "available") {
    fail(t(`Unknown stack "${stackId}" for ${pack.label}. Available: ${defaultStack(pack)}.`, `Nepoznat stack "${stackId}" za šablon ${quoted(pack)}. Postoji: ${defaultStack(pack)}.`));
  }
  return { pack, stack };
}

/** Advanced: the owner picks the template by hand. */
async function pickTemplate(current: Template, mode: "new" | "existing", onCancel?: string): Promise<Template> {
  const types = loadProjectTypes();
  const id = await ask(
    select({
      message: mode === "new" ? t("Which template?", "Koji šablon?") : t("Which template's rules and skills?", "Pravila i skill-ovi kog šablona?"),
      options: templateMenu(types, mode),
      initialValue: current?.pack.id ?? "none",
    }),
    onCancel,
  );
  const pack = types.find((x) => x.id === id);
  if (!pack) return null;
  // One stack to choose from isn't a question.
  const choices = (pack.stacks ?? []).filter((s) => s.status === "available").length;
  const stackId =
    choices > 1 ? await ask(select({ message: t("Which stack?", "Koji stack?"), options: stackOptions(pack), initialValue: defaultStack(pack) }), onCancel) : defaultStack(pack);
  return { pack, stack: pack.stacks!.find((s) => s.id === stackId)! };
}

/**
 * The last screen before anything is written: the summary, then go, cancel, or (advanced) a template chosen by
 * hand, which brings the summary back. `accept` checks a picked template, and says why when it can't be used.
 */
async function review(opts: {
  mode: "new" | "existing";
  template: Template;
  title: string;
  question: string;
  cancelled: string;
  summary: (template: Template) => string[];
  accept: (template: Template) => Promise<boolean>;
}): Promise<Template> {
  let template = opts.template;
  for (;;) {
    p.note(opts.summary(template).join("\n"), opts.title);
    const answer = await ask(
      select({
        message: opts.question,
        options: [
          { value: "go", label: t("Yes", "Da") },
          {
            value: "advanced",
            label: template
              ? t("Advanced: change the template", "Napredno: promeni šablon")
              : opts.mode === "new"
                ? t("Advanced: start from a template", "Napredno: kreni od šablona")
                : t("Advanced: add a template's rules and skills", "Napredno: dodaj pravila i skill-ove šablona"),
            hint: t("only if you already know which one you want", "samo ako već znaš koji hoćeš"),
          },
          { value: "cancel", label: t("No, cancel", "Ne, prekini") },
        ],
        initialValue: "go",
      }),
      opts.cancelled,
    );
    if (answer === "go") return template;
    if (answer === "cancel") fail(opts.cancelled);
    const picked = await pickTemplate(template, opts.mode, opts.cancelled);
    if (!picked || (await opts.accept(picked))) template = picked;
  }
}

/** How many agents /autopilot may run at once: the flag, the prompt, or the default. */
async function chooseAgents(args: Args, interactive: boolean): Promise<number> {
  const machine = machineEstimate();
  if (args.agents) {
    const n = parseAgents(args.agents);
    if (n === null) {
      fail(t(`--agents takes light, normal, high, max or a number from 1 to ${MAX_AGENTS}.`, `--agents prima light, normal, high, max ili broj od 1 do ${MAX_AGENTS}.`));
    }
    if (n > machine.agents) {
      p.log.warn(
        t(
          `${n} agents at once is more than this computer runs comfortably (about ${machine.agents}). It still works; builds just wait for each other.`,
          `${n} ${noun(n, "agent", "agenta", "agenata")} odjednom je više nego što ovaj računar nosi bez muke (oko ${machine.agents}). Radi i tako, samo build-ovi čekaju jedan na drugi.`,
        ),
      );
    }
    return n;
  }
  if (!interactive) return DEFAULT_AGENTS;
  const fits = (n: number) => 
    n <= machine.agents
      ? t("fits this computer", "u redu za ovaj računar")
      : t(`more than this computer runs comfortably (about ${machine.agents})`, `više nego što ovaj računar nosi bez muke (oko ${machine.agents})`);
  const choice = await ask(
    select({
      message: `${t("How many agents may build at the same time?", "Koliko agenata sme da gradi u isto vreme?")} ${pc.dim(
        t(
          `(this computer: ${machine.cores} cores, ${machine.memoryGb} GB memory)`,
          `(ovaj računar: ${machine.cores} ${noun(machine.cores, "jezgro", "jezgra", "jezgara")}, ${machine.memoryGb} GB memorije)`,
        ),
      )}`,
      options: AGENT_PROFILES.map((profile) => ({
        value: profile.agents,
        label: `${labelOf(profile)}: ${profile.agents}`,
        hint: [
          fits(profile.agents),
          profile.value === "normal" ? t("recommended", "preporučeno") : "",
          profile.agents >= 20 ? t("uses your Claude usage much faster", "mnogo brže troši tvoj Claude limit") : "",
        ]
          .filter(Boolean)
          .join(" · "),
      })),
      initialValue: DEFAULT_AGENTS,
    }),
  );
  return choice;
}

/** The summary lines a new and an existing project share. */
const languageRow = () => row(t("Language", "Jezik"), t("Loxper and the agents talk to you in English", "Loxper i agenti pričaju s tobom na srpskom"));
const extensionsRow = (n: number) => row(t("Extensions", "Ekstenzije"), n ? t(`${n} in VS Code`, `${n} u VS Code-u`) : t("none", "nijedna"));
const agentsAtOnce = (n: number) => t(`up to ${n} building at once`, `najviše ${n} odjednom`);

type Extensions = {
  /** VS Code's command, or null when it isn't found: nothing can be installed now. */
  code: string | null;
  /** The owner wants extensions, whether or not VS Code was found. */
  wanted: boolean;
  /** The ids to install now, for the template chosen in the end. */
  ids: (template: Template) => string[];
};

/** The ids in --extensions, or null when the flag isn't there or says all. */
function listedExtensions(args: Args): string[] | null {
  if (!args.extensions || args.extensions === "all") return null;
  return args.extensions === "none" ? [] : args.extensions.split(",").map((s) => s.trim()).filter(Boolean);
}

/** Which VS Code extensions to install: the flag, the prompt, or all by default. A template picked afterwards adds its own. */
async function chooseExtensions(args: Args, template: Template, interactive: boolean): Promise<Extensions> {
  const code = findVSCode();
  const recommended = recommendedExtensions(loadPack("core"), template?.pack ?? null);
  const listed = listedExtensions(args);
  let chosen: string[] = listed ?? recommended.map((e) => e.id);
  if (!args.extensions && interactive && code && recommended.length) {
    chosen = await ask(
      multiselect<string>({
        message: `${t("Install our recommended VS Code extensions?", "Da instaliram VS Code ekstenzije koje preporučujemo?")} ${pc.dim(t("(space to toggle, enter to confirm)", "(razmak bira, Enter potvrđuje)"))}`,
        options: recommended.map((e) => ({ value: e.id, label: labelOf(e), hint: hintOf(e) })),
        initialValues: chosen,
        required: false,
      }),
    );
  }
  const wanted = chosen.length > 0;
  if (wanted && !code) {
    p.log.warn(
      t(
        "VS Code wasn't found, so its extensions can't be installed now. VS Code suggests them when you open the project (.vscode/extensions.json).",
        "VS Code nije pronađen, pa ekstenzije sada ne mogu da se instaliraju. VS Code će ih sam predložiti kad otvoriš projekat (.vscode/extensions.json).",
      ),
    );
  }
  const own = (from: Template) => (from?.pack.editorExtensions ?? []).map((e) => e.id);
  return {
    code,
    wanted,
    ids: (final) => {
      if (!code || !wanted) return [];
      if (listed || final?.pack.id === template?.pack.id) return chosen;
      // Another template than the question was asked for: its extensions instead of the first one's.
      const general = (loadPack("core").editorExtensions ?? []).map((e) => e.id);
      const kept = chosen.filter((id) => general.includes(id) || !own(template).includes(id));
      return [...new Set([...own(final), ...kept])];
    },
  };
}

type Args = {
  language?: string;
  agents?: string;
  "no-template"?: boolean;
  type?: string;
  stack?: string;
  extensions?: string;
  idea?: string;
  "no-git"?: boolean;
  yes?: boolean;
  "dry-run"?: boolean;
  force?: boolean;
};

async function create(args: Args, dirArg: string | undefined, interactive: boolean): Promise<void> {
  // 1. Where? Empty means this folder. A folder with files is an existing project.
  let dirInput = dirArg;
  if (!dirInput) {
    if (!interactive) {
      fail(
        t(
          `Give the project folder as the first argument (. for this folder), e.g. ${RUN} ${DEFAULT_DIR} --yes`,
          `Navedi folder projekta kao prvi argument (. za ovaj folder), npr. ${RUN} ${DEFAULT_DIR} --yes`,
        ),
      );
    }
    dirInput = await ask(
      p.text({
        message: `${t("Where should the project go?", "Gde da stoji projekat?")} ${pc.dim(
          t(
            `(a new folder's name, or leave empty to use this folder: ${basename(process.cwd())})`,
            `(ime novog foldera, ili ostavi prazno za ovaj folder: ${basename(process.cwd())})`,
          ),
        )}`,
        placeholder: t(`${DEFAULT_DIR}, or empty for this folder`, `${DEFAULT_DIR}, ili prazno za ovaj folder`),
        defaultValue: ".",
        validate: (v) => {
          const state = inspectTarget(resolve(v || "."));
          return state.kind === "invalid" ? state.reason : undefined;
        },
      }),
    );
  }
  const target = resolve(dirInput || ".");
  const state = inspectTarget(target);
  if (state.kind === "invalid") fail(state.reason);
  if (state.kind === "existing") return addToExisting(args, target, interactive);
  const shown = relative(process.cwd(), target) || ".";

  // 2. A template only when it was named with --type: otherwise /plan-project recommends one, or none.
  let template = templateFromFlags(args);
  const { hasGit } = await checkTools(template !== null, interactive);

  // Git: the project is its own repository, unless it sits inside another one.
  const repo = hasGit ? enclosingRepo(target) : null;
  let gitPlan: "init" | "commit" | "skip" = "init";
  if (args["no-git"] || !hasGit) gitPlan = "skip";
  else if (repo && resolve(repo) === target) gitPlan = "commit";
  else if (repo) {
    const msg = t(
      `${shown} is inside another git repository (${repo}). The project won't get its own repository; that's usually not what you want for a project you'll push to GitHub.`,
      `${shown} je unutar drugog git repozitorijuma (${repo}). Projekat neće dobiti svoj repozitorijum, a to obično nije dobro za projekat koji ide na GitHub.`,
    );
    if (interactive) {
      const go = await ask(confirm({ message: `${msg}\n  ${t("Create it there anyway?", "Da ga ipak napravim tu?")}`, initialValue: false }));
      if (!go) fail(t("Nothing was created. Run this from the folder where you keep your projects.", "Ništa nije napravljeno. Pokreni ovo iz foldera u kom držiš projekte."));
    } else p.log.warn(msg);
    gitPlan = "skip";
  }
  if (!hasGit && !args["no-git"]) {
    p.log.warn(t("git wasn't found: the project won't get a repository or a first commit.", "git nije pronađen: projekat neće dobiti repozitorijum ni prvi commit."));
  }

  // 3. VS Code extensions, then how many agents may build at once.
  const editor = await chooseExtensions(args, template, interactive);
  const agents = await chooseAgents(args, interactive);

  // 4. Summary and go, with the template under Advanced.
  if (interactive) {
    template = await review({
      mode: "new",
      template,
      title: t("Ready to create your project", "Sve je spremno za tvoj projekat"),
      question: t("Create it?", "Da ga napravim?"),
      cancelled: nothingCreated(),
      summary: (final) => [
        row("Folder", shown === "." ? t(`this folder (${basename(target)})`, `ovaj folder (${basename(target)})`) : shown),
        languageRow(),
        extensionsRow(editor.ids(final).length),
        row(
          t("Agents", "Agenti"),
          `${agentsAtOnce(agents)} ${pc.dim(t("(change later: update --agents <n>)", "(menja se i kasnije: update --agents <n>)"))}`,
        ),
        row(
          "Git",
          gitPlan === "init"
            ? t("new repository + first commit", "nov repozitorijum + prvi commit")
            : gitPlan === "commit"
              ? t("first commit", "prvi commit")
              : t("no", "ne"),
        ),
        row(
          t("Template", "Šablon"),
          final
            ? `${labelOf(final.pack)} · ${labelOf(final.stack)}`
            : t("decided with you while planning: Sveta recommends one, or none", "biramo ga zajedno u planiranju: Sveta preporuči neki, ili nijedan"),
        ),
      ],
      accept: async () => {
        await checkTools(true, true);
        return true;
      },
    });
  }
  const starter = hasStarter(template?.pack ?? null);
  const extensions = editor.ids(template);

  const ctx: Ctx = {
    target,
    parent: dirname(target),
    name: packageName(basename(target)),
    core: loadPack("core"),
    pack: template?.pack ?? null,
    stackId: template?.stack.id ?? null,
    language: language(),
    agents,
    extensions: editor.wanted,
    installed: [],
    warnings: [],
  };
  // What was in the folder before (nothing, or only .git / .DS_Store), to undo a failed run exactly.
  const before = existsSync(target) ? new Set(readdirSync(target)) : null;
  const ext = extensions.length ? [extensionsStep(editor.code!, extensions)] : [];
  // A template's starter app is built later, once the plan is approved (`setup`), in the layout the plan chose.
  const steps: Step[] = template
    ? [workflowStep("new"), skillsStep(), ...(starter ? [mcpStep()] : []), ...ext, manifestStep(VERSION)]
    : [workflowStep("new"), ...ext, manifestStep(VERSION)];
  if (gitPlan !== "skip") steps.push(commitStep(gitPlan === "init"));
  if (!interactive) {
    p.log.info(
      template
        ? t(
            `Creating a ${template.pack.label} (${template.stack.label}) in ${target}`,
            `Pravim projekat u ${target} (šablon: ${labelOf(template.pack)}, ${labelOf(template.stack)})`,
          )
        : t(`Creating a project in ${target}`, `Pravim projekat u ${target}`),
    );
  }
  await runSteps(ctx, steps, interactive, () => undoNewProject(target, before));

  for (const w of ctx.warnings) p.log.warn(w);

  p.outro(`${done()} ${pc.bold(shown === "." ? t("Your project", "Tvoj projekat") : shown)} ${t("is ready.", "je spreman.")}`);
  const idea = args.idea?.trim();
  const prompt = idea ? `/plan-project ${idea}` : "/plan-project";
  printHandoff({
    prompt,
    claude: claudeCommand(),
    promptHint: [
      idea
        ? t("Claude starts from your idea and talks it through with you", "Claude kreće od tvoje ideje i razrađuje je s tobom")
        : t("Claude asks you about your project and talks it through with you", "Claude te pita o projektu i razrađuje ga s tobom"),
      template
        ? t(", then writes one plan for you to approve.", ", pa piše jedan plan koji ti odobravaš.")
        : t(
            ", recommends what to build it with (one of our templates, or none), then writes one plan for you to approve.",
            ", preporučuje od čega da krenete (neki od naših šablona ili nijedan), pa piše jedan plan koji ti odobravaš.",
          ),
      starter
        ? t(" Once you approve it, it sets up the starter app.", " Kad ga odobriš, postavlja početnu aplikaciju.")
        : template
          ? t(" The agents build everything from it: there's no starter to clean up.", " Agenti sve grade iz njega: nema početne aplikacije koju treba čistiti.")
          : "",
    ].join(""),
    folder: shown === "." ? null : shown,
    commands: commandGroups(template !== null, false),
    guide: `${shown === "." ? "" : `${shown}/`}docs/agents/loxper/README.md`,
  });
}

/** Adds Loxper to a project that already exists, whatever it's built with, and hands over to /adopt-project. */
async function addToExisting(args: Args, target: string, interactive: boolean): Promise<void> {
  await checkTools(false, interactive);
  const shown = relative(process.cwd(), target) || ".";
  // Said up front, not asked: the one confirmation comes after the summary ("Add it?").
  if (interactive) {
    p.log.info(
      `${t(
        `${shown === "." ? "This folder" : shown} already has files, so Loxper is added to it as an existing project.`,
        `U ${shown === "." ? "ovom folderu" : `folderu ${shown}`} već ima fajlova, pa se Loxper dodaje kao u postojeći projekat.`,
      )} ${pc.dim(t("(For a new project instead, give a new folder's name.)", "(Za nov projekat navedi ime novog foldera.)"))}`,
    );
  }

  let template = templateFromFlags(args);
  /** The one check Loxper makes about technology: a template's rules are written for its own kind of app. */
  const fitsCode = async (picked: Template): Promise<boolean> => {
    await checkTools(true, interactive);
    const packages = picked?.pack.appPackages ?? [];
    if (!picked || !packages.length || packages.some((pkg) => dependsOn(target, pkg))) return true;
    const names = packages.map((pkg) => ({ next: "Next.js", astro: "Astro" })[pkg] ?? pkg).join(t(" or ", " ili "));
    const missing = packages.map((pkg) => `"${pkg}"`).join(t(" or ", " ili "));
    const msg = t(
      `This doesn't look like ${/^[AEIOU]/.test(names) ? "an" : "a"} ${names} app (no ${missing} in package.json), and the ${picked.pack.label} template's rules are written for one.`,
      `Ovo ne liči na ${names} aplikaciju (nema ${missing} u package.json), a pravila šablona ${quoted(picked.pack)} su pisana za takvu.`,
    );
    if (!interactive) {
      if (!args.force) fail(`${msg} ${t("Run it without --type instead (or pass --force).", "Pokreni ovo bez --type (ili dodaj --force).")}`);
      return true;
    }
    return ask(confirm({ message: `${msg}\n  ${t("Add them anyway?", "Da ih ipak dodam?")}`, initialValue: false }), cancelledUnchanged());
  };
  if (template && !(await fitsCode(template))) {
    fail(t("Nothing changed. Run it again without --type: /adopt-project sets up rules that fit your code.", "Ništa nije promenjeno. Pokreni ponovo bez --type: /adopt-project postavlja pravila po meri tvog koda."));
  }

  // A clean tree makes `git status` show exactly what Loxper adds.
  const status = tryRunSync("git", ["status", "--porcelain"], target);
  if (status === null) {
    const msg = t(
      "This project isn't in a git repository, so there's no diff to review what Loxper adds. Run `git init` and commit first.",
      "Ovaj projekat nije u git repozitorijumu, pa nećeš moći da pregledaš šta Loxper dodaje. Prvo pokreni `git init` i napravi commit.",
    );
    if (!interactive && !args.force) fail(`${msg} ${orForce()}`);
    if (interactive && !(await ask(confirm({ message: `${msg}\n  ${goOnAnyway()}`, initialValue: false }), cancelledUnchanged()))) {
      fail(nothingChanged());
    }
  } else if (status !== "" && !args.force) {
    const msg = t(
      "You have uncommitted changes. Commit or stash them first, so `git status` shows exactly what Loxper adds.",
      "Ima izmena koje nisu u commit-u. Prvo napravi commit ili stash, da `git status` pokaže tačno ono što Loxper dodaje.",
    );
    if (!interactive) fail(`${msg} ${orForce()}`);
    if (!(await ask(confirm({ message: `${msg}\n  ${goOnAnyway()}`, initialValue: false }), cancelledUnchanged()))) fail(nothingChanged());
  }

  const editor = await chooseExtensions(args, template, interactive);
  const agents = await chooseAgents(args, interactive);
  if (interactive) {
    template = await review({
      mode: "existing",
      template,
      title: t("Ready to add Loxper", "Sve je spremno da dodam Loxper"),
      question: t("Add it?", "Da ga dodam?"),
      cancelled: cancelledUnchanged(),
      summary: (final) => [
        row(t("Adds", "Dodaje"), t("the Loxper workflow (.claude/, AGENTS.md, CLAUDE.md, docs/)", "Loxper workflow (.claude/, AGENTS.md, CLAUDE.md, docs/)")),
        row(t("Keeps", "Čuva"), t("every file you already have; your code isn't touched", "svaki fajl koji već imaš; tvoj kod se ne dira")),
        row(
          t("Rules", "Pravila"),
          final
            ? t(`the ${final.pack.label} template's (${final.stack.label})`, `iz šablona ${quoted(final.pack)} (${labelOf(final.stack)})`) +
                (hasStarter(final.pack) ? t(", never its starter app", ", bez njegove početne aplikacije") : "")
            : t("/adopt-project learns your code and sets up rules and checks that fit it", "/adopt-project upozna tvoj kod i postavi pravila i provere po njegovoj meri"),
        ),
        extensionsRow(editor.ids(final).length),
        row(t("Agents", "Agenti"), agentsAtOnce(agents)),
        languageRow(),
        row("Git", t("nothing is committed: you review the changes first", "ništa ne ide u commit: prvo ti pregledaš izmene")),
      ],
      accept: fitsCode,
    });
  }
  const extensions = editor.ids(template);

  const ctx: Ctx = {
    target,
    parent: dirname(target),
    name: packageName(basename(target)),
    core: loadPack("core"),
    pack: template?.pack ?? null,
    stackId: template?.stack.id ?? null,
    language: language(),
    agents,
    extensions: editor.wanted,
    installed: [],
    warnings: [],
  };
  if (!interactive) {
    p.log.info(
      t(`Adding Loxper to the project in ${target}`, `Dodajem Loxper u projekat u ${target}`) +
        (template ? t(` (${template.stack.label} template)`, ` (šablon: ${labelOf(template.stack)})`) : ""),
    );
  }
  await runSteps(
    ctx,
    [
      workflowStep("existing"),
      ...(template ? [skillsStep(), ...(hasStarter(template.pack) ? [mcpStep()] : [])] : []),
      ...(extensions.length ? [extensionsStep(editor.code!, extensions)] : []),
      manifestStep(VERSION),
    ],
    interactive,
  );
  for (const w of ctx.warnings) p.log.warn(w);

  p.outro(`${done()} ${t("Loxper is added to", "Loxper je dodat u")} ${pc.bold(shown === "." ? t("this project", "ovaj projekat") : shown)}.`);
  printHandoff({
    first: [[t("Review what Loxper added, then commit it", "Pregledaj šta je Loxper dodao, pa napravi commit"), shown === "." ? "git status" : `git -C ${shown} status`]],
    prompt: "/adopt-project",
    claude: claudeCommand(),
    promptHint: t(
      "Claude reads the code, writes the docs as the project is today, lists the gaps and asks how far to align.",
      "Claude čita kod, opisuje projekat kakav je danas, navodi šta nedostaje i pita koliko toga da uskladi.",
    ),
    folder: shown === "." ? null : shown,
    commands: commandGroups(template !== null, true),
    guide: `${shown === "." ? "" : `${shown}/`}docs/agents/loxper/README.md`,
  });
}

/** `claude` as this terminal starts it, or null. Installed with npm on Windows it's `claude.cmd`: PowerShell refuses plain `claude` then. */
function claudeCommand(): string | null {
  const found = which("claude");
  return found && /\.cmd$/i.test(found) ? "claude.cmd" : found ? "claude" : null;
}

/** What you can do once the project is set up, in the order you'll need it. */
function commandGroups(template: boolean, existing: boolean): CommandGroup[] {
  return [
    {
      title: t("Plan", "Planiranje"),
      agent: "orchestrator",
      items: [
        existing
          ? [
              t("/plan-project <what's next>", "/plan-project <šta je sledeće>"),
              t("plan what you want to build next: questions, docs, milestones", "planira šta sledeće gradiš: pitanja, dokumenti, etape (milestone)"),
            ]
          : ["/plan-project", t("plan the project with you: questions, docs, milestones", "planira projekat s tobom: pitanja, dokumenti, etape (milestone)")],
        ["/plan-milestone M01", t("split a milestone into tasks, after the plan is approved", "deli etapu na zadatke, kad odobriš plan")],
        ["/plan-status", t("where everything stands and what to run next", "dokle se stiglo i šta je sledeće")],
      ],
    },
    {
      title: t("Build", "Gradnja"),
      agent: "implementer",
      items: [
        ["/autopilot M01", t("build a whole milestone on its own: each task built, checked, fixed, committed", "sam gradi celu etapu: svaki zadatak napravi, proveri, popravi i stavi u commit")],
        ["/implement T001", t("build one task, to follow along step by step", "gradi jedan zadatak, da pratiš korak po korak")],
      ],
    },
    {
      title: t("Check", "Provera"),
      agent: "verifier",
      items: [
        ["/verify-milestone M01", t("check a milestone as a whole, then the QA agent (autopilot runs it by itself)", "proverava etapu kao celinu, pa pušta QA agenta (autopilot to radi sam)")],
        ["/qa M01", t("you try what was built, with step-by-step instructions", "ti isprobaš šta je napravljeno, uz uputstvo korak po korak")],
      ],
    },
    {
      title: t("In the terminal", "U terminalu"),
      items: [
        ...(template
          ? ([["pnpm dev", existing ? t("run the app", "pokreće aplikaciju") : t("run the app, once /plan-project has set it up", "pokreće aplikaciju, kad je /plan-project postavi")]] as [string, string][])
          : []),
        ["node .claude/tooling/plan-view/server.mjs", t("watch the agents build a milestone, live", "gledaj uživo kako agenti grade etapu")],
        [`${RUN} update`, t("take a newer Loxper workflow into the project", "donosi noviji Loxper workflow u projekat")],
      ],
    },
  ];
}

/** Removes what a failed new-project run made: the whole folder if it created it, otherwise only the new entries. */
function undoNewProject(target: string, before: Set<string> | null): void {
  if (!existsSync(target)) return;
  // An installer that is still stopping can write while this runs: retry, and never crash over it.
  const opts = { recursive: true, force: true, maxRetries: 10, retryDelay: 200 };
  try {
    if (before === null) rmSync(target, opts);
    else for (const entry of readdirSync(target)) if (!before.has(entry)) rmSync(join(target, entry), opts);
  } catch {
    p.log.warn(
      t(
        `Some of what was created couldn't be removed. Delete ${before === null ? "the folder" : "the new files in"} ${target} by hand before running this again.`,
        `Deo onoga što je napravljeno nije mogao da se ukloni. Pre nego što ovo pokreneš ponovo, ručno obriši ${before === null ? "folder" : "nove fajlove u"} ${target}.`,
      ),
    );
  }
}

/** package.json lists the package as a dependency. */
function dependsOn(dir: string, pkg: string): boolean {
  try {
    const json = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    return Boolean(json.dependencies?.[pkg] ?? json.devDependencies?.[pkg]);
  } catch {
    return false;
  }
}

/**
 * Builds the template's starter app in a project that has the workflow but no app yet. /plan-project runs it
 * once the owner approves the plan, so nothing exists before the decisions are made.
 */
async function setup(args: Args, dirArg: string | undefined, interactive: boolean): Promise<void> {
  const target = resolve(dirArg ?? ".");
  const shown = relative(process.cwd(), target) || ".";
  const found = findProject(target);
  if (!found) fail(t(`${shown} isn't a ${BRAND} project (no ${MANIFEST_PATH}). Create one first: ${RUN}`, `${shown} nije ${BRAND} projekat (nema ${MANIFEST_PATH}). Prvo ga napravi: ${RUN}`));
  const manifest = found.manifest;
  if (found.legacy) {
    fail(
      t(
        `This project was set up with ${LEGACY.brand} ${manifest.loxper}. Build its starter app with that version:`,
        `Ovaj projekat je napravljen u verziji ${LEGACY.brand} ${manifest.loxper}. Početnu aplikaciju napravi tom verzijom:`,
      ) + `\n  ${NPX} --yes ${LEGACY.package}@${manifest.loxper} setup --yes\n${orBringOver()}`,
    );
  }
  if (!manifest.type || !manifest.stack) {
    fail(
      t(
        "This project has no template, so there's no starter app to set up: M01 Foundation sets it up in the technology the plan chose.",
        "Ovaj projekat nema šablon, pa nema ni početne aplikacije: sve postavlja etapa M01 Foundation, u tehnologiji koju je plan izabrao.",
      ),
    );
  }
  const pack = loadPack(manifest.type);
  if (!hasStarter(pack)) {
    fail(
      t(
        `The ${pack.label} template has no starter app: once you approve the plan, /plan-project prepares an empty project and the agents build everything from the plan.`,
        `Šablon ${quoted(pack)} nema početnu aplikaciju: kad odobriš plan, /plan-project priprema prazan projekat, a agenti sve grade iz plana.`,
      ),
    );
  }
  if (existsSync(join(target, "package.json"))) {
    fail(
      t(
        "The app is already set up here (package.json exists). To refresh the stack, run /setup-project in Claude Code.",
        "Aplikacija je ovde već postavljena (package.json postoji). Da osvežiš stack, pokreni /setup-project u Claude Code-u.",
      ),
    );
  }
  if (compareVersions(manifest.loxper, VERSION) > 0) {
    fail(`${newerThanThis(manifest)} ${NPX} ${PACKAGE}@${manifest.loxper} setup`);
  }
  if (manifest.loxper !== VERSION) {
    p.log.warn(
      t(
        `This project's workflow is ${BRAND} ${manifest.loxper}, and this is ${VERSION}: the starter app comes from ${VERSION}.`,
        `Workflow ovog projekta je ${BRAND} ${manifest.loxper}, a ovo je ${VERSION}: početna aplikacija dolazi iz ${VERSION}.`,
      ),
    );
  }
  const stack = pack.stacks?.find((s) => s.id === manifest.stack);
  if (!stack) fail(t(`Unknown stack "${manifest.stack}" for ${pack.label}.`, `Nepoznat stack "${manifest.stack}" za šablon ${quoted(pack)}.`));
  await checkTools(true, interactive);

  // A clean tree: the starter app becomes one commit of its own, the project's clean baseline.
  const status = args["no-git"] ? null : tryRunSync("git", ["status", "--porcelain"], target);
  if (status && !args.force) {
    fail(
      t(
        "You have uncommitted changes. Commit them first (the approved plan, for example), so the starter app is a commit of its own (or pass --force).",
        "Ima izmena koje nisu u commit-u. Prvo napravi commit (na primer za odobreni plan), da početna aplikacija bude commit za sebe (ili dodaj --force).",
      ),
    );
  }
  if (interactive) {
    p.note(
      [
        row(
          t("Builds", "Pravi"),
          t(
            `the ${stack.label} starter app: one plain page, Loxper's structure, Supabase clients, env check, logger`,
            `početnu aplikaciju (${labelOf(stack)}): jedna jednostavna stranica, Loxperova struktura, Supabase klijenti, provera env-a, logger`,
          ),
        ),
        row(t("Then", "Zatim"), t("records the installed versions in Tech.md and runs the checks", "upisuje instalirane verzije u Tech.md i pokreće provere")),
        row("Git", status === "" ? t(`one commit: "${STARTER_COMMIT}"`, `jedan commit: "${STARTER_COMMIT}"`) : t("no commit", "bez commit-a")),
      ].join("\n"),
      t("Set up the starter app", "Postavljanje početne aplikacije"),
    );
    const go = await ask(confirm({ message: t("Set it up?", "Da je postavim?") }), cancelledUnchanged());
    if (!go) fail(nothingChanged());
  }

  const ctx: Ctx = {
    target,
    parent: dirname(target),
    name: packageName(basename(target)),
    core: loadPack("core"),
    pack,
    stackId: manifest.stack,
    language: manifest.language ?? "en",
    installed: [],
    warnings: [],
  };
  const before = new Set(readdirSync(target));
  // A failed setup leaves the project as it was: new entries removed, the files it edited restored.
  const undo = () => {
    undoNewProject(target, before);
    if (status === "") tryRunSync("git", ["checkout", "--", "."], target);
  };
  const steps: Step[] = [...stackModule(manifest.stack).scaffold, stackDocsStep(manifest.stack), checksStep()];
  if (status === "") steps.push(commitStep(false, STARTER_COMMIT));
  if (!interactive) p.log.info(t(`Setting up the ${stack.label} starter app in ${target}`, `Postavljam početnu aplikaciju (${labelOf(stack)}) u ${target}`));
  await runSteps(ctx, steps, interactive, undo);
  for (const w of ctx.warnings) p.log.warn(w);
  const committed = status === "";
  p.outro(
    `${done()} ${t(
      `The starter app is set up${committed ? " and committed" : ""}. Back in Claude Code, /plan-project goes on with the prerequisites.`,
      `Početna aplikacija je postavljena${committed ? " i u commit-u" : ""}. Nazad u Claude Code-u, /plan-project nastavlja sa pripremama.`,
    )}`,
  );
}

async function update(args: Args, dirArg: string | undefined, interactive: boolean): Promise<void> {
  const target = resolve(dirArg ?? ".");
  const shown = relative(process.cwd(), target) || ".";
  const found = findProject(target);
  if (!found) {
    fail(
      t(
        `${shown} isn't a ${BRAND} project (no ${MANIFEST_PATH}). To add ${BRAND} to it, run: ${RUN} ${shown}`,
        `${shown} nije ${BRAND} projekat (nema ${MANIFEST_PATH}). Da dodaš ${BRAND} u njega, pokreni: ${RUN} ${shown}`,
      ),
    );
  }
  const { manifest, legacy } = found;
  if (compareVersions(manifest.loxper, VERSION) > 0) {
    fail(`${newerThanThis(manifest)} ${RUN} update`);
  }
  if (found.stale) {
    p.log.warn(
      t(
        `${shown} has both ${PROJECT_DIR}/ and ${LEGACY.dir}/. ${PROJECT_DIR}/ is used; ${LEGACY.dir}/ is a leftover from ${LEGACY.brand}: delete it once you've merged anything in ${LEGACY.dir}/incoming/.`,
        `${shown} ima i ${PROJECT_DIR}/ i ${LEGACY.dir}/. Koristi se ${PROJECT_DIR}/, a ${LEGACY.dir}/ je ostatak iz vremena kad se ${BRAND} zvao ${LEGACY.brand}: obriši ga kad preuzmeš ono što ti treba iz ${LEGACY.dir}/incoming/.`,
      ),
    );
  }
  if (args["no-template"] || args.type || args.stack) {
    const to = templateFromFlags(args);
    if (legacy) {
      const madeWith = t(
        `This project was set up with ${LEGACY.brand} ${manifest.loxper}.`,
        `Ovaj projekat je napravljen u verziji ${LEGACY.brand} ${manifest.loxper}.`,
      );
      fail(
        to
          ? `${madeWith} ${t(`Bring it over to ${BRAND} first:`, `Prvo ga prebaci na ${BRAND}:`)} ${RUN} update`
          : `${madeWith} ${t("Drop the template with that version:", "Šablon izbaci tom verzijom:")}\n` +
              `  ${NPX} --yes ${LEGACY.package}@${manifest.loxper} update --no-template --yes\n${orBringOver()}`,
      );
    }
    // The template's files come from this version, so the rest of the workflow must be on it too.
    if (to && manifest.loxper !== VERSION) {
      fail(
        t(
          `This project's workflow is ${BRAND} ${manifest.loxper}, and this is ${VERSION}. Run ${RUN} update first, commit, then change the template.`,
          `Workflow ovog projekta je ${BRAND} ${manifest.loxper}, a ovo je ${VERSION}. Prvo pokreni ${RUN} update, napravi commit, pa onda promeni šablon.`,
        ),
      );
    }
    return changeTemplate(args, target, manifest, to, interactive);
  }
  // --agents changes only the limit: no workflow update, no clean-tree check (it's one number in the manifest).
  if (args.agents) {
    const agents = await chooseAgents(args, false);
    if (!args["dry-run"]) {
      // A project not moved over yet keeps its .specpilot/manifest.json: its agents read the limit there.
      if (legacy) patchLegacyManifest(target, { agents });
      else saveManifest(target, { ...manifest, agents });
    }
    const limit = args["dry-run"]
      ? t(`Would set the agent limit to ${agents}`, `Ograničenje bi bilo ${agents}`)
      : t(`Set the agent limit to ${agents}`, `Novo ograničenje je ${agents}`);
    p.outro(
      `${limit}: ${t(`/autopilot runs up to ${agents} agents at once.`, `/autopilot pokreće najviše ${agents} ${noun(agents, "agenta", "agenta", "agenata")} odjednom.`)}` +
        (legacy ? `\n${pc.dim(t(`This is a ${LEGACY.brand} project: \`${RUN} update\` brings it over to ${BRAND}.`, `Ovo je ${LEGACY.brand} projekat: \`${RUN} update\` ga prebacuje na ${BRAND}.`))}` : ""),
    );
    return;
  }
  const pack = manifest.type ? loadPack(manifest.type) : null;
  const packs = projectPacks(manifest.type, manifest.language);
  p.log.info(`${shown}: ${legacy ? LEGACY.brand : BRAND} ${manifest.loxper} → ${BRAND} ${VERSION} (${pack ? labelOf(pack) : t("no template", "bez šablona")})`);

  // A Loxper project: its folder moves to .loxper/ as part of this update.
  const scan = legacy ? scanLegacy(target) : null;
  if (scan && scan.strayNew.length) {
    fail(
      t(
        `${PROJECT_DIR}/ already exists here and holds ${scan.strayNew.join(", ")}. Move that out of the way, then run update again.`,
        `${PROJECT_DIR}/ ovde već postoji i u njemu je ${scan.strayNew.join(", ")}. Skloni to, pa ponovo pokreni update.`,
      ),
    );
  }
  if (scan && scan.pending.length && !args.force) {
    fail(
      t(
        `${LEGACY.dir}/incoming/ still holds ${files(scan.pending.length)} from an earlier update that you haven't merged:`,
        `U ${LEGACY.dir}/incoming/ još stoji ${files(scan.pending.length)} iz ranijeg ažuriranja, a nije spojeno sa tvojim:`,
      ) +
        `\n${scan.pending.slice(0, 8).map((f) => `  ${f}`).join("\n")}\n` +
        t(
          "Merge them into your files (or delete them), commit, then run update again. --force goes on and drops them.",
          "Spoji to sa svojim fajlovima (ili obriši), napravi commit, pa ponovo pokreni update. --force nastavlja i odbacuje ih.",
        ),
    );
  }

  const plan = planUpdate(target, manifest, packs);
  const ctx: Ctx = {
    target,
    parent: dirname(target),
    name: packageName(basename(target)),
    core: packs[0],
    pack,
    stackId: manifest.stack ?? null,
    language: manifest.language ?? "en",
    installed: [],
    warnings: [],
  };
  const skills = pack ? outdatedVendorSkills(ctx) : [];

  if (!legacy && !hasChanges(plan) && skills.length === 0) {
    if (manifest.loxper !== VERSION && !args["dry-run"]) applyUpdate(target, manifest, packs, plan, VERSION);
    p.outro(`${pc.green(t("Already up to date.", "Sve je već aktuelno."))} ${t(`Nothing in your workflow files changes in ${VERSION}.`, `Verzija ${VERSION} ne menja ništa u tvojim fajlovima workflow-a.`)}`);
    return;
  }

  const count = (l: string[]) => files(l.length);
  const [green, yellow, dim] = [pc.green, pc.yellow, pc.dim];
  const lines = [
    scan ? row(t("Moves", "Premešta"), `${LEGACY.dir}/ → ${PROJECT_DIR}/ ${t(`(${LEGACY.brand} is ${BRAND} now)`, `(${LEGACY.brand} se sada zove ${BRAND})`)}`, green) : "",
    ...plan.moves.map((m) => row(t("Moves", "Premešta"), `${m.from} → ${m.to}`, green)),
    scan?.prettierLines.length ? row(t("Changes", "Menja"), `.prettierignore: ${scan.prettierLines.join(", ")} → ${t("the new folder names", "nova imena foldera")}`, green) : "",
    scan?.pending.length
      ? row(t("Drops", "Odbacuje"), t(`${count(scan.pending)} in ${LEGACY.dir}/incoming/ you hadn't merged (--force)`, `${count(scan.pending)} u ${LEGACY.dir}/incoming/, još nije spojeno sa tvojim (--force)`), yellow)
      : "",
    plan.update.length ? row(t("Updated", "Osvežava"), t(`${count(plan.update)} you hadn't changed`, `${count(plan.update)} bez tvojih izmena`), green) : "",
    plan.add.length ? row(t("Added", "Dodaje"), t(`${count(plan.add)}, new in this version`, `${count(plan.add)}, novo u ovoj verziji`), green) : "",
    plan.remove.length ? row(t("Removed", "Uklanja"), `${t(`${count(plan.remove)} this version no longer has`, `${count(plan.remove)}, izbačeno iz ove verzije`)}\n${listed(plan.remove)}`, yellow) : "",
    plan.merge.length
      ? row(
          t("To merge", "Za spajanje"),
          `${t(`${count(plan.merge)} you edited that this version also changed:`, `${count(plan.merge)} sa tvojim izmenama, promenjeno i u ovoj verziji:`)}\n${listed(plan.merge)}\n  ${t(
            `The new versions go to ${INCOMING_DIR}/; yours stay as they are.`,
            `Nove verzije idu u ${INCOMING_DIR}/; tvoje ostaju kakve jesu.`,
          )}`,
          yellow,
        )
      : "",
    plan.keep.length ? row(t("Kept", "Čuva"), t(`${count(plan.keep)} with your edits, unchanged in this version`, `${count(plan.keep)} sa tvojim izmenama, bez promena u ovoj verziji`), dim) : "",
    plan.deleted.length ? row(t("Skipped", "Preskače"), t(`${count(plan.deleted)} you deleted`, `${count(plan.deleted)}, ranije obrisano kod tebe`), dim) : "",
    skills.length ? row(t("Skills", "Skill-ovi"), `${t("reinstall at the pinned versions:", "ponovo instalira na zadate verzije:")} ${skills.join(", ")}`, green) : "",
  ].filter(Boolean);
  p.note(lines.join("\n"), args["dry-run"] ? t("What the update would do", "Šta bi ažuriranje uradilo") : t("What the update will do", "Šta će ažuriranje uraditi"));
  if (args["dry-run"]) {
    p.outro(dryRunDone());
    return;
  }

  // A clean tree makes `git diff` show exactly what the update changed.
  const status = tryRunSync("git", ["status", "--porcelain"], target);
  if (status === null) {
    p.log.warn(t("This project isn't a git repository: there's no diff to review the update with.", "Ovaj projekat nije git repozitorijum: nema diff-a u kom bi se videlo šta je promenjeno."));
  } else if (status !== "" && !args.force) {
    fail(
      t(
        "You have uncommitted changes. Commit or stash them first, so `git diff` shows exactly what the update changed (or pass --force).",
        "Ima izmena koje nisu u commit-u. Prvo napravi commit ili stash, da `git diff` pokaže tačno ono što je ažuriranje promenilo (ili dodaj --force).",
      ),
    );
  }
  if (interactive) {
    const go = await ask(confirm({ message: t("Update the workflow files?", "Da osvežim fajlove workflow-a?") }), cancelledUnchanged());
    if (!go) fail(nothingChanged());
  }

  if (legacy) {
    migrateLegacy(target);
    p.log.success(t(`Moved ${LEGACY.dir}/ to ${PROJECT_DIR}/`, `${LEGACY.dir}/ je sada ${PROJECT_DIR}/`));
  }
  applyUpdate(target, manifest, packs, plan, VERSION);
  p.log.success(t(`Workflow files updated to ${VERSION}`, `Fajlovi workflow-a su na verziji ${VERSION}`));
  if (skills.length) {
    await checkTools(true, interactive);
    await runSteps(
      ctx,
      [{ title: t("Reinstall agent skills", "Ponovno instaliranje skill-ova za agente"), run: (c) => installVendorSkills(c, skills) }],
      interactive,
    );
  }
  for (const w of ctx.warnings) p.log.warn(w);
  if (legacy) {
    // Files the update didn't replace (you edited them) may still name the old folder or package.
    const old = [...plan.keep, ...plan.merge].filter((rel) => {
      try {
        return /\.specpilot\/|create-specpilot|docs\/agents\/specpilot/.test(readFileSync(join(target, rel), "utf8"));
      } catch {
        return false;
      }
    });
    if (old.length) {
      p.log.warn(
        t(
          `These files you edited still name ${LEGACY.dir}/, ${LEGACY.package} or docs/agents/specpilot/: ${old.join(", ")}. Their new versions are in ${INCOMING_DIR}/ or already match; merge them.`,
          `U ovim fajlovima sa tvojim izmenama još piše ${LEGACY.dir}/, ${LEGACY.package} ili docs/agents/specpilot/: ${old.join(", ")}. Nove verzije su u ${INCOMING_DIR}/ ili se već poklapaju; spoji ih.`,
        ),
      );
    }
    if (scan?.sidecars.length) {
      p.log.warn(
        `${scan.sidecars.join(t(" and ", " i "))}: ${t(
          `old copies from when ${LEGACY.brand} was added. Delete them once you've merged what you need.`,
          `stare kopije iz vremena kad je dodat ${LEGACY.brand}. Obriši ih kad preuzmeš ono što ti treba.`,
        )}`,
      );
    }
  }
  p.note(
    [
      `git diff                 ${t("review what changed", "pregledaj šta je promenjeno")}`,
      plan.merge.length ? mergeIncoming() : "",
      legacy || plan.add.length ? `git add -A && git commit -m "Update ${BRAND} to ${VERSION}"` : `git commit -am "Update ${BRAND} to ${VERSION}"`,
    ]
      .filter(Boolean)
      .join("\n"),
    nextSteps(),
  );
  p.outro(`${pc.green(t("Done.", "Gotovo."))} ${t("Your code, docs and settings weren't touched.", "Tvoj kod, dokumenti i podešavanja nisu dirani.")}`);
}

/**
 * Changes the template of a project that has no app yet: to another one, or to none. Planning runs it when the
 * idea fits a different template than the project started with (a website started as a web app), or none at all.
 * Files of the old template nobody changed go, the new one's come in, and the project's docs start from its versions.
 */
async function changeTemplate(args: Args, target: string, manifest: Manifest, to: Template, interactive: boolean): Promise<void> {
  if ((manifest.type ?? null) === (to?.pack.id ?? null)) {
    fail(
      to
        ? t(`This project already uses the ${to.pack.label} template.`, `Ovaj projekat već koristi šablon ${quoted(to.pack)}.`)
        : t("This project has no template already.", "Ovaj projekat ni sada nema šablon."),
    );
  }
  if (existsSync(join(target, "package.json"))) {
    fail(
      manifest.type
        ? t(
            `The app is already set up here (package.json exists), so the template can't be ${to ? "changed" : "dropped"}: its rules describe this code. Start a new project ${to ? `with the ${to.pack.label} template` : "without a template"} instead.`,
            `Aplikacija je ovde već postavljena (package.json postoji), pa šablon ne može da se ${to ? "promeni" : "izbaci"}: njegova pravila opisuju ovaj kod. Umesto toga napravi nov projekat ${to ? `sa šablonom ${quoted(to.pack)}` : "bez šablona"}.`,
          )
        : t(
            `There's already an app here (package.json exists), so the ${to!.pack.label} template can't be added now. Start a new project with it instead.`,
            `Ovde već postoji aplikacija (package.json postoji), pa šablon ${quoted(to!.pack)} sada ne može da se doda. Umesto toga napravi nov projekat sa njim.`,
          ),
    );
  }
  const old = manifest.type ? loadPack(manifest.type) : null;
  const packs = projectPacks(to?.pack.id ?? null, manifest.language);
  const owned = new Set(packs.flatMap((p) => p.projectOwned ?? []));
  const plan = planUpdate(target, { ...manifest, projectOwned: [...owned] }, packs);
  // Project-owned files the two templates ship differently (Tech.md with its decided stack): the new version, if untouched.
  const reset: string[] = [];
  const edited: string[] = [];
  for (const rel of owned) {
    const installed = manifest.files[rel];
    const src = plan.sources.get(rel);
    if (!installed || !src || trackedHash(rel, readFileSync(src)) === installed) continue;
    if (hashFile(target, rel) === installed) reset.push(rel);
    else edited.push(rel);
  }
  const vendorSkills = (old?.vendorSkills ?? []).flatMap((g) => g.skills).filter((s) => existsSync(join(target, ".claude/skills", s)));
  const yours = [...plan.keep, ...plan.merge, ...edited];
  // The template's own VS Code extensions, when the owner took Loxper's at the start (or asks for them now).
  const named = listedExtensions(args);
  const wantsExtensions = args.extensions ? named?.length !== 0 : manifest.extensions === true;
  const extensions = to && wantsExtensions ? (named ?? (to.pack.editorExtensions ?? []).map((e) => e.id)) : [];
  const code = extensions.length ? findVSCode() : null;

  p.note(
    [
      old
        ? row(
            t("Removes", "Uklanja"),
            t(
              `the ${old.label} template's files you haven't changed (${plan.remove.length}) and its agent skills (${vendorSkills.length})${hasStarter(old) ? ", and its MCP server" : ""}`,
              `fajlove šablona ${quoted(old)} bez tvojih izmena (${plan.remove.length}) i njegove skill-ove (${vendorSkills.length})${hasStarter(old) ? ", kao i njegov MCP server" : ""}`,
            ),
            pc.yellow,
          )
        : "",
      to ? row(t("Adds", "Dodaje"), t(`the ${to.pack.label} template's files (${plan.add.length}) and its agent skills`, `fajlove šablona ${quoted(to.pack)} (${plan.add.length}) i njegove skill-ove`), pc.green) : "",
      plan.update.length
        ? row(
            t("Replaces", "Zamenjuje"),
            t(
              `${plan.update.length} with the version for ${to ? "this template" : "projects without a template"} (CLAUDE.md, rules)`,
              `${files(plan.update.length)} verzijom za ${to ? "ovaj šablon" : "projekte bez šablona"} (CLAUDE.md, pravila)`,
            ),
            pc.green,
          )
        : "",
      reset.length
        ? row(
            t("Resets", "Vraća"),
            `${reset.join(", ")} ${to ? t("to this template's version", "na verziju iz ovog šablona") : t("to the blank template: the technology is chosen while planning", "na prazan obrazac: tehnologija se bira u planiranju")}`,
            pc.green,
          )
        : "",
      code ? row(t("Installs", "Instalira"), t(`its VS Code extensions (${extensions.length})`, `njegove VS Code ekstenzije (${extensions.length})`), pc.green) : "",
      yours.length
        ? row(
            t("Keeps", "Čuva"),
            `${t("what you edited:", "tvoje izmene:")} ${yours.join(", ")}` +
              (to ? `\n${" ".repeat(12)}${t(`(this template's versions go to ${INCOMING_DIR}/, to merge)`, `(verzije iz ovog šablona idu u ${INCOMING_DIR}/, za spajanje)`)}` : ""),
          )
        : "",
      row(t("Keeps", "Čuva"), t("your discovery notes and plan (docs/discovery/, docs/plan/)", "tvoje beleške i plan (docs/discovery/, docs/plan/)")),
    ]
      .filter(Boolean)
      .join("\n"),
    args["dry-run"]
      ? to
        ? t(`What changing to the ${to.pack.label} template would do`, `Šta bi uradio prelazak na šablon ${quoted(to.pack)}`)
        : t("What dropping the template would do", "Šta bi uradilo izbacivanje šablona")
      : to
        ? t(`Change to the ${to.pack.label} template`, `Prelazak na šablon ${quoted(to.pack)}`)
        : t("Drop the template", "Izbacivanje šablona"),
  );
  if (args["dry-run"]) return void p.outro(dryRunDone());
  const status = tryRunSync("git", ["status", "--porcelain"], target);
  if (status && !args.force) {
    fail(
      t(
        "You have uncommitted changes. Commit them first, so `git diff` shows exactly what changed (or pass --force).",
        "Ima izmena koje nisu u commit-u. Prvo napravi commit, da `git diff` pokaže tačno šta je promenjeno (ili dodaj --force).",
      ),
    );
  }
  const sure = to ? t(`Change to the ${to.pack.label} template?`, `Da pređem na šablon ${quoted(to.pack)}?`) : t("Drop the template?", "Da izbacim šablon?");
  if (interactive && !(await ask(confirm({ message: sure, initialValue: false }), cancelledUnchanged()))) fail(nothingChanged());
  if (to) await checkTools(true, interactive);

  // Without a template, edited files simply stay as they are; a new template's versions of them go to incoming/.
  const merge = to ? [...plan.merge, ...edited] : [];
  applyUpdate(target, { ...manifest, type: to?.pack.id ?? null, stack: to?.stack.id ?? null, projectOwned: [...owned] }, packs, { ...plan, merge }, manifest.loxper);
  for (const rel of reset) copyFileSync(plan.sources.get(rel)!, join(target, rel));
  const saved = readManifest(target)!;
  for (const rel of reset) saved.files[rel] = hashFile(target, rel)!;
  saveManifest(target, saved);
  // Folders the removed files leave empty (a skill's references/, the skill itself) go too.
  for (const rel of plan.remove) {
    for (let dir = dirname(join(target, rel)); dir.startsWith(target + sep) && existsSync(dir) && readdirSync(dir).length === 0; dir = dirname(dir)) {
      rmSync(dir, { recursive: true });
    }
  }
  for (const s of vendorSkills) rmSync(join(target, ".claude/skills", s), { recursive: true, force: true });
  if (old) rmSync(join(target, "skills-lock.json"), { force: true });
  const mcpFile = join(target, ".mcp.json");
  if (hasStarter(old) && existsSync(mcpFile)) {
    const mcp = JSON.parse(readFileSync(mcpFile, "utf8"));
    delete mcp.mcpServers?.["next-devtools"];
    if (Object.keys(mcp.mcpServers ?? {}).length === 0 && Object.keys(mcp).length <= 1) rmSync(mcpFile);
    else writeFileSync(mcpFile, JSON.stringify(mcp, null, 2) + "\n");
  }
  const recs = join(target, ".vscode/extensions.json");
  if (existsSync(recs)) {
    const ids = recommendedExtensions(loadPack("core"), to?.pack ?? null).map((e) => e.id);
    writeFileSync(recs, JSON.stringify({ recommendations: ids }, null, 2) + "\n");
  }
  if (to) {
    ensureGitignore(target, ["!.env.example"]);
    const ctx: Ctx = {
      target,
      parent: dirname(target),
      name: packageName(basename(target)),
      core: loadPack("core"),
      pack: to.pack,
      stackId: to.stack.id,
      language: manifest.language ?? "en",
      installed: [],
      warnings: [],
    };
    await runSteps(ctx, [skillsStep(), ...(hasStarter(to.pack) ? [mcpStep()] : []), ...(code ? [extensionsStep(code, extensions)] : [])], interactive);
    for (const w of ctx.warnings) p.log.warn(w);
  }
  p.log.success(
    to
      ? t(`This project uses the ${to.pack.label} template now.`, `Ovaj projekat sada koristi šablon ${quoted(to.pack)}.`)
      : t("The template is dropped: this is a project without a template now.", "Šablon je izbačen: ovo je sada projekat bez šablona."),
  );
  p.note(
    [
      `git diff                 ${t("review what changed", "pregledaj šta je promenjeno")}`,
      to ? `git add -A && git commit -m "Change to the ${to.pack.label} template"` : 'git commit -am "Drop the template"',
      merge.length ? mergeIncoming() : "",
      "",
      to
        ? t(
            "Then /plan-project goes on from where you were. A new Claude Code session loads the template's rules and skills by itself.",
            "Zatim /plan-project nastavlja gde ste stali. Nova sesija u Claude Code-u sama učitava pravila i skill-ove šablona.",
          )
        : t("Then, in Claude Code: /plan-project goes on and chooses the technology with you.", "Zatim, u Claude Code-u: /plan-project nastavlja i bira tehnologiju s tobom."),
    ]
      .filter((l, i, all) => l !== "" || all[i - 1] !== "")
      .join("\n"),
    nextSteps(),
  );
  p.outro(done());
}

/** Takes the Loxper workflow out of a project: only the files it added that nobody changed. */
async function remove(args: Args, dirArg: string | undefined, interactive: boolean): Promise<void> {
  const target = resolve(dirArg ?? ".");
  const shown = relative(process.cwd(), target) || ".";
  const found = findProject(target);
  if (!found) fail(t(`${shown} isn't a ${BRAND} project (no ${MANIFEST_PATH}). There's nothing to remove.`, `${shown} nije ${BRAND} projekat (nema ${MANIFEST_PATH}). Nema šta da se ukloni.`));
  const manifest = found.manifest;
  const folders = [found.dir, ...(found.stale ? [LEGACY.dir] : [])].map((d) => `${d}/`).join(t(" and ", " i "));
  const plan = planRemove(target, manifest);
  const vendorSkills = manifest.type ? (loadPack(manifest.type).vendorSkills ?? []).flatMap((g) => g.skills) : [];
  p.note(
    [
      row(
        t("Removes", "Uklanja"),
        t(`${files(plan.remove.length)} ${BRAND} added that you haven't changed, and ${folders}`, `${files(plan.remove.length)} iz Loxpera bez tvojih izmena, i ${folders}`),
        pc.red,
      ),
      plan.keep.length ? row(t("Keeps", "Čuva"), `${t(`${plan.keep.length} of them that you changed:`, `${files(plan.keep.length)} iz Loxpera sa tvojim izmenama:`)}\n${listed(plan.keep)}`) : "",
      row(
        t("Keeps", "Čuva"),
        t(
          "your code, and what you and the agents wrote: the filled-in docs, docs/plan/, docs/discovery/",
          "tvoj kod i sve što ste ti i agenti napisali: popunjeni dokumenti, docs/plan/, docs/discovery/",
        ),
      ),
      vendorSkills.length
        ? row(
            t("Keeps", "Čuva"),
            t(
              `the template's agent skills in .claude/skills/ (${vendorSkills.join(", ")}): delete them if you don't use them`,
              `skill-ove iz šablona u .claude/skills/ (${vendorSkills.join(", ")}): obriši ih ako ti ne trebaju`,
            ),
          )
        : "",
    ]
      .filter(Boolean)
      .join("\n"),
    args["dry-run"] ? t("What removing Loxper would do", "Šta bi uradilo uklanjanje Loxpera") : t("What removing Loxper does", "Šta radi uklanjanje Loxpera"),
  );
  if (args["dry-run"]) {
    p.outro(dryRunDone());
    return;
  }
  // A clean tree makes `git status` show exactly what was removed, and git can bring it back.
  const status = tryRunSync("git", ["status", "--porcelain"], target);
  if (status === null && !args.force) {
    fail(
      t(
        "This project isn't in a git repository, so nothing could bring the files back. Pass --force to remove them anyway.",
        "Ovaj projekat nije u git repozitorijumu, pa obrisane fajlove ništa ne bi moglo da vrati. Dodaj --force da ih ipak ukloniš.",
      ),
    );
  }
  if (status && !args.force) {
    fail(
      t(
        "You have uncommitted changes. Commit or stash them first, so `git status` shows exactly what was removed (or pass --force).",
        "Ima izmena koje nisu u commit-u. Prvo napravi commit ili stash, da `git status` pokaže tačno šta je uklonjeno (ili dodaj --force).",
      ),
    );
  }
  if (interactive) {
    const go = await ask(confirm({ message: t("Remove Loxper from this project?", "Da uklonim Loxper iz ovog projekta?"), initialValue: false }), cancelledUnchanged());
    if (!go) fail(nothingChanged());
  }
  applyRemove(target, plan, [...(loadPack("core").gitignore ?? []), "!.env.example"]);
  p.log.success(t(`Removed ${files(plan.remove.length)} and ${folders}`, `Uklonjeno: ${files(plan.remove.length)} i ${folders}`));
  p.note(
    [
      `git status               ${t("review what was removed", "pregledaj šta je uklonjeno")}`,
      'git commit -am "Remove Loxper"',
      "",
      pc.dim(t("Changed your mind? git checkout . brings it all back.", "Ipak ne? git checkout . vraća sve.")),
    ].join("\n"),
    nextSteps(),
  );
  p.outro(`${done()} ${t("Loxper is removed; your code wasn't touched.", "Loxper je uklonjen; tvoj kod nije diran.")}`);
}

async function main(): Promise<void> {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        language: { type: "string" },
        agents: { type: "string" },
        "no-template": { type: "boolean" },
        type: { type: "string" },
        stack: { type: "string" },
        extensions: { type: "string" },
        idea: { type: "string" },
        "no-git": { type: "boolean" },
        yes: { type: "boolean", short: "y" },
        "dry-run": { type: "boolean" },
        force: { type: "boolean" },
        questions: { type: "boolean" },
        version: { type: "boolean", short: "v" },
        help: { type: "boolean", short: "h" },
      },
    });
  } catch (e: any) {
    console.error(`${e.message}\n${HELP}`);
    process.exit(1);
  }
  const { values: args, positionals } = parsed;
  if (args.help) return void console.log(HELP);
  if (args.version) return void console.log(VERSION);
  if (args.questions) return void console.log(JSON.stringify(questionsForAgents(loadProjectTypes(), VERSION), null, 2));

  const interactive = !args.yes && Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const command = (["update", "remove", "setup"] as const).find((c) => c === positionals[0]) ?? "create";
  if (args.language && !LANGUAGES.includes(args.language as Language)) fail(`Unknown language "${args.language}". Available: ${LANGUAGES.join(", ")}.`);
  const known = knownLanguage(args, command, positionals[1]);
  if (known) setLanguage(known);
  const asksLanguage = interactive && command === "create" && !known;

  const latest = latestVersion();
  const about = {
    create: () => t("Spec-driven agentic development, set up in a minute", "Spec-driven agentic development, spremno za minut"),
    setup: () => t("Build the starter app the plan was approved for", "Pravi početnu aplikaciju za odobreni plan"),
    update: () => t("Update the Loxper workflow in a project", "Osvežava Loxper workflow u projektu"),
    remove: () => t("Remove the Loxper workflow from a project", "Uklanja Loxper workflow iz projekta"),
  };
  const heading = {
    create: () => t("Set up a project", "Postavljanje projekta"),
    setup: () => t("Starter app", "Početna aplikacija"),
    update: () => t("Update", "Ažuriranje"),
    remove: () => t("Remove", "Uklanjanje"),
  };
  await intro(VERSION, about[command](), interactive && command === "create");
  p.intro(violet(asksLanguage ? "Set up a project · Postavljanje projekta" : heading[command]()));

  // The language is the very first question, so every message after it, a missing git included, is in it.
  if (asksLanguage) await chooseLanguage();

  // An older copy cached by npx: say so, before anything is set up with it.
  const newest = await latest;
  if (newest && compareVersions(newest, VERSION) > 0) {
    p.log.warn(
      t(
        `${BRAND} ${newest} is out, and this is ${VERSION}. For the newest, stop here (Ctrl+C) and run:`,
        `Izašao je ${BRAND} ${newest}, a ovo je ${VERSION}. Za najnoviji, prekini ovde (Ctrl+C) i pokreni:`,
      ) + `\n${sky(`${RUN}${command === "create" ? "" : ` ${command}`}`)}`,
    );
  }

  // Then git, before the other questions. --no-git (a new project without a repository) and --force skip it.
  if (!args["no-git"] && !args.force) await ensureGit(interactive);

  if (command === "setup") return setup(args, positionals[1], interactive);
  if (command === "update") return update(args, positionals[1], interactive);
  if (command === "remove") return remove(args, positionals[1], interactive);
  return create(args, positionals[0], interactive);
}

main().catch((e) => {
  const log = saveTranscript();
  p.cancel(`${t("Something went wrong:", "Nešto nije u redu:")} ${e?.stack ?? e}\n${t("Full log:", "Ceo zapis:")} ${log}`);
  process.exit(1);
});
