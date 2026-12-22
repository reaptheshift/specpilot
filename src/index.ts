#!/usr/bin/env node
import * as p from "@clack/prompts";
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import pc from "picocolors";
import type { Ctx, Step } from "./context.js";
import { findVSCode } from "./editors.js";
import { BRAND, LEGACY, PACKAGE, PROJECT_DIR, RUN } from "./brand.js";
import {
  ensureGitignore,
  findProject,
  hashFile,
  hasStarter,
  LANGUAGES,
  LEGACY_MANIFEST_PATH,
  loadPack,
  loadProjectTypes,
  MANIFEST_PATH,
  PACKAGE_ROOT,
  PACKS_DIR,
  patchLegacyManifest,
  projectPacks,
  readManifest,
  recommendedExtensions,
  saveManifest,
  trackedHash,
  type Language,
  type Manifest,
  type Pack,
  type Stack,
} from "./packs.js";
import { DEFAULT_DIR, defaultStack, questionsForAgents, stackOptions, templateOptions, typeOptions } from "./questions.js";
import { AGENT_PROFILES, DEFAULT_AGENTS, machineEstimate, MAX_AGENTS, parseAgents } from "./agents.js";
import { applyRemove, planRemove } from "./remove.js";
import { commandLine, run, saveTranscript, tail, tryRunSync, which } from "./run.js";
import { intro, mint, printHandoff, sky, violet } from "./ui.js";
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
  ${sky("npx create-loxper@latest")}                    asks you everything
  ${sky("npx create-loxper@latest <directory>")} [options]
  ${sky("npx create-loxper@latest .")}                  add Loxper to the existing project you're in
  ${sky("npx create-loxper@latest setup")} [directory]  build the web app template's starter app (/plan-project
                                                 runs it once you approve the plan)
  ${sky("npx create-loxper@latest update")} [directory] take this version's workflow into a project
  ${sky("npx create-loxper@latest remove")} [directory] take Loxper out of a project (your code stays)

${violet("Options")}
  --language <en|sr>     the language the agents talk to you in: en (default) | sr (Serbian)
  --no-template          start without a template: any language or framework, chosen while planning
                         (the default when adding Loxper to an existing project). With update:
                         drop the template from a project that has no app yet
  --type <id>            a template: web-app | website (mobile-app is coming soon). With update:
                         change the template of a project that has no app yet
  --stack <id>           the template's stack: nextjs-supabase for web-app, astro-or-nextjs for
                         website (the only one each has, so you can leave it out)
  --extensions <list>    VS Code extensions to install: all (default) | none | comma-separated ids
  --agents <n>           how many agents may build at once: light (4) | normal (10, default) | high (20)
                         | max (30) | a number up to 50. With update: change it in a project
  --idea <text>          a sentence about your project, put into the /plan-project prompt it prints
  --no-git               don't create a git repository or the first commit (git isn't needed then)
  -y, --yes              don't ask: use the flags and the defaults (for agents and scripts)
  --questions            print the questions as JSON, for an agent that asks them itself
  -v, --version          print the version
  -h, --help             print this help

${violet("Setup, update and remove options")}
  --dry-run              show what would change, change nothing (update, remove)
  --force                go ahead with uncommitted changes or without git (setup, update, or
                         adding to an existing project)

${violet("Examples, without prompts")}
  ${sky("npx create-loxper@latest my-app --type web-app --yes")}
  ${sky("npx create-loxper@latest my-site --type website --yes")}
  ${sky("npx create-loxper@latest my-tool --no-template --yes")}
  ${sky("npx create-loxper@latest . --extensions none --yes")}        (in an existing project)

Loxper sets the project up and stops. It then shows the prompt to paste into Claude Code.
With the web app template, the starter app is built after you approve the plan, in the layout the plan
chose. The website template has no starter: the agents build the whole site from your plan and design.
`;

/** The commit setup makes. Projects set up before the rename have "Starter app from Loxper". */
const STARTER_COMMIT = `Starter app from ${BRAND}`;

const IGNORABLE = new Set([".DS_Store", "Thumbs.db", ".git"]);
const NAME_RE = /^[a-z0-9][a-z0-9._-]*$/;

type TargetState = { kind: "new" } | { kind: "existing" } | { kind: "invalid"; reason: string };

function inspectTarget(target: string): TargetState {
  const root = PACKAGE_ROOT.replace(/[\\/]$/, "");
  if (target === root || target.startsWith(root + sep)) {
    return { kind: "invalid", reason: "That's inside Loxper's own folder. Create your project somewhere else." };
  }
  if (!existsSync(target)) return { kind: "new" };
  if (!statSync(target).isDirectory()) return { kind: "invalid", reason: `${target} is a file, not a folder.` };
  if (existsSync(join(target, MANIFEST_PATH))) {
    return { kind: "invalid", reason: `That's already a ${BRAND} project. To take a newer workflow into it, run: ${RUN} update` };
  }
  if (existsSync(join(target, LEGACY_MANIFEST_PATH))) {
    return {
      kind: "invalid",
      reason: `That's a ${LEGACY.brand} project (${BRAND}'s earlier name). To bring it up to date, run: ${RUN} update`,
    };
  }
  if (existsSync(join(target, ".claude/commands/plan-project.md"))) {
    return {
      kind: "invalid",
      reason:
        `${BRAND}'s setup didn't finish here: the workflow files are there, but not ${MANIFEST_PATH}. ` +
        "If it was a new project, delete the folder and run this again. If it's your existing project, " +
        "`git status` shows what was added: undo that (git stash -u, or git clean), then run this again.",
    };
  }
  const entries = readdirSync(target).filter((e) => !IGNORABLE.has(e));
  return entries.length === 0 ? { kind: "new" } : { kind: "existing" };
}

const NAME_HINT = "Use lowercase letters, digits, '-', '_' or '.' for the folder name (the template makes it the package name), e.g. my-app.";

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

async function ask<T>(prompt: Promise<T>, onCancel = "Cancelled. Nothing was created."): Promise<Exclude<T, symbol>> {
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
  p.cancel(cleanup ? "Stopped. What was created so far is removed." : "Stopped.");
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
      if (spin) spin.error(`${step.title}: failed`);
      if (step.required) {
        const log = saveTranscript();
        cleanup?.();
        const undone = cleanup ? "\nWhat was created so far is removed: fix the problem, then run this again." : "";
        fail(`${step.title} failed: ${e?.message ?? e}${output}${undone}\n\nFull log: ${log}`);
      }
      if (!spin) p.log.warn(`${step.title}: failed`);
      ctx.warnings.push(`${step.title} failed: ${e?.message ?? e}${output}`);
    }
  }
}

/** Node always; pnpm only for a template, which installs packages with it (offered through Corepack). */
async function checkTools(template: boolean, interactive: boolean): Promise<{ hasGit: boolean }> {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 20 || (major === 20 && minor < 12)) fail(`Loxper needs Node.js 20.12 or newer (you have ${process.versions.node}).`);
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
    const manual = "Install Git for Windows from https://git-scm.com/downloads/win, then open a new terminal and run this again.";
    // winget is an app alias that a file check can miss: ask it for its version instead.
    return tryRunSync("winget", ["--version"], process.cwd()) !== null
      ? { command: ["winget", "install", "--id", "Git.Git", "-e", "--source", "winget", "--accept-package-agreements", "--accept-source-agreements"], label: "Git for Windows now with winget", manual }
      : { manual };
  }
  if (process.platform === "darwin") {
    const manual = "Install it with `xcode-select --install` (Apple's command line tools include git) or `brew install git`, then run this again.";
    return which("brew") ? { command: ["brew", "install", "git"], label: "git now with Homebrew", manual } : { manual };
  }
  return { manual: "Install it with your package manager (for example `sudo apt install git` or `sudo dnf install git`), then run this again." };
}

/**
 * Git comes first: the agents commit every finished task, and adding, updating or removing Loxper is
 * reviewed with git. Checked before any question, with an install offered where one command does it.
 */
async function ensureGit(interactive: boolean): Promise<void> {
  if (gitWorks()) return;
  const why = "Loxper needs git: the agents commit every finished task, and you review what Loxper adds or changes with it.";
  const how = gitInstall();
  if (!interactive || !how.command) fail(`git isn't installed. ${why}\n${how.manual}`);
  const go = await ask(p.confirm({ message: `git isn't installed. ${why}\n  Install ${how.label}? ${pc.dim(`(${how.command.join(" ")})`)}` }));
  if (!go) fail(how.manual);
  // The installer shows its own progress (and on Windows may ask for permission).
  const line = commandLine(how.command[0], how.command.slice(1));
  const res = spawnSync(line.file, line.args, { stdio: "inherit", shell: line.shell });
  if (res.status !== 0) fail(`Installing git didn't work. ${how.manual}`);
  // A new install isn't on this terminal's PATH yet: add Git for Windows' usual folder for this run.
  const gitCmd = join(process.env.ProgramFiles ?? "C:\\Program Files", "Git", "cmd");
  if (process.platform === "win32" && existsSync(gitCmd)) process.env.PATH = `${gitCmd};${process.env.PATH ?? ""}`;
  if (!gitWorks()) fail("git is installed, but this terminal can't see it yet. Open a new terminal and run this again.");
  p.log.success("git is installed.");
}

async function offerPnpm(interactive: boolean): Promise<void> {
  const manual = "Install it with `npm install -g pnpm` (or `corepack enable pnpm`), then run this again.";
  const missing = "The template uses pnpm, and it isn't installed.";
  if (!interactive || !which("corepack")) fail(`${missing} ${manual}`);
  const go = await ask(p.confirm({ message: `${missing} Turn it on now? ${pc.dim("(corepack enable pnpm, which comes with Node.js)")}` }));
  if (!go) fail(manual);
  try {
    await run("corepack", ["enable", "pnpm"], { cwd: process.cwd() });
  } catch (e: any) {
    fail(`corepack enable pnpm didn't work${e?.output ? `:\n${pc.dim(tail(e.output, 5))}` : "."}\n${manual}`);
  }
  if (!which("pnpm")) fail(`pnpm still isn't on your PATH. ${manual}`);
  // Corepack would otherwise ask before downloading pnpm the first time a command runs.
  process.env.COREPACK_ENABLE_DOWNLOAD_PROMPT ??= "0";
  p.log.success("pnpm is on.");
}

/** The language the agents talk to the owner in. Loxper's own messages stay in English for now. */
async function chooseLanguage(args: Args, interactive: boolean): Promise<Language> {
  if (args.language) {
    if (!LANGUAGES.includes(args.language as Language)) fail(`Unknown language "${args.language}". Available: ${LANGUAGES.join(", ")}.`);
    return args.language as Language;
  }
  if (!interactive) return "en";
  return ask(
    p.select<Language>({
      message: "Which language should the agents talk to you in?",
      options: [
        { value: "en", label: "English" },
        { value: "sr", label: "Srpski", hint: "latinica, ekavica, jednostavan jezik; kod i dokumenti ostaju na engleskom" },
      ],
      initialValue: "en",
    }),
  );
}

type Template = { pack: Pack; stack: Stack } | null;

/**
 * A template (a starter app with its stack, rules and skills) or none (the core workflow only, for any
 * technology). New projects default to the template; existing projects to none.
 */
async function chooseTemplate(args: Args, interactive: boolean, mode: "new" | "existing"): Promise<Template> {
  const picked = Boolean(args.type || args.stack);
  if (args["no-template"] && picked) fail("Use either --no-template or --type/--stack, not both.");
  if (args["no-template"]) return null;
  let useTemplate = picked || (mode === "new" && !interactive);
  if (!picked && interactive) {
    const answer = await ask(
      p.select({
        message: mode === "new" ? "Start from a template?" : "Add a template's rules and skills?",
        options: templateOptions(mode),
        initialValue: mode === "new" ? "template" : "none",
      }),
      mode === "new" ? undefined : "Cancelled. Nothing changed.",
    );
    useTemplate = answer === "template";
  }
  if (!useTemplate) return null;

  const types = loadProjectTypes();
  const available = types.filter((t) => t.status === "available");
  const typeId: string =
    args.type ??
    (interactive ? await ask(p.select({ message: "What are we building today?", options: typeOptions(types) })) : available[0].id);
  const pack = types.find((t) => t.id === typeId);
  if (!pack) fail(`Unknown type "${typeId}". Available: ${available.map((t) => t.id).join(", ")}.`);
  if (pack.status !== "available") fail(`${pack.label} is coming soon. Today Loxper's templates build: ${available.map((t) => t.label).join(", ")}.`);
  // One stack to choose from isn't a question.
  const choices = (pack.stacks ?? []).filter((s) => s.status === "available").length;
  const stackId: string =
    args.stack ??
    (interactive && choices > 1
      ? await ask(p.select({ message: "Which stack?", options: stackOptions(pack), initialValue: defaultStack(pack) }))
      : defaultStack(pack)!);
  const stack = pack.stacks?.find((s) => s.id === stackId);
  if (!stack || stack.status !== "available") fail(`Unknown stack "${stackId}" for ${pack.label}. Available: ${defaultStack(pack)}.`);
  return { pack, stack };
}

/** How many agents /autopilot may run at once: the flag, the prompt, or the default. */
async function chooseAgents(args: Args, interactive: boolean): Promise<number> {
  const machine = machineEstimate();
  if (args.agents) {
    const n = parseAgents(args.agents);
    if (n === null) fail(`--agents takes light, normal, high, max or a number from 1 to ${MAX_AGENTS}.`);
    if (n > machine.agents) p.log.warn(`${n} agents at once is more than this computer runs comfortably (about ${machine.agents}). It still works; builds just wait for each other.`);
    return n;
  }
  if (!interactive) return DEFAULT_AGENTS;
  const fits = (n: number) => (n <= machine.agents ? "fits this computer" : `more than this computer runs comfortably (about ${machine.agents})`);
  const choice = await ask(
    p.select({
      message: `How many agents may build at the same time? ${pc.dim(`(this computer: ${machine.cores} cores, ${machine.memoryGb} GB memory)`)}`,
      options: AGENT_PROFILES.map((profile) => ({
        value: profile.agents,
        label: `${profile.label}: ${profile.agents}`,
        hint: `${fits(profile.agents)}${profile.value === "normal" ? " · recommended" : ""}${profile.agents >= 20 ? " · uses your Claude usage much faster" : ""}`,
      })),
      initialValue: DEFAULT_AGENTS,
    }),
  );
  return choice;
}

/** Which VS Code extensions to install: the flag, the prompt, or all by default. */
async function chooseExtensions(args: Args, template: Template, interactive: boolean): Promise<{ code: string | null; extensions: string[] }> {
  const code = findVSCode();
  const recommended = recommendedExtensions(loadPack("core"), template?.pack ?? null);
  let extensions: string[] = recommended.map((e) => e.id);
  if (args.extensions) {
    extensions = args.extensions === "all" ? extensions : args.extensions === "none" ? [] : args.extensions.split(",").map((s) => s.trim()).filter(Boolean);
  } else if (interactive && code && recommended.length) {
    extensions = await ask(
      p.multiselect<string>({
        message: `Install our recommended VS Code extensions? ${pc.dim("(space to toggle, enter to confirm)")}`,
        options: recommended.map((e) => ({ value: e.id, label: e.label, hint: e.hint })),
        initialValues: extensions,
        required: false,
      }),
    );
  }
  if (extensions.length && !code) {
    p.log.warn("VS Code wasn't found, so its extensions can't be installed now. VS Code suggests them when you open the project (.vscode/extensions.json).");
  }
  return { code, extensions: code ? extensions : [] };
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
  // 1. The language the agents talk to you in.
  const language = await chooseLanguage(args, interactive);

  // 2. Where? Empty means this folder. A folder with files is an existing project.
  let dirInput = dirArg;
  if (!dirInput) {
    if (!interactive) fail(`Give the project folder as the first argument (. for this folder), e.g. npx create-loxper@latest ${DEFAULT_DIR} --yes`);
    dirInput = await ask(
      p.text({
        message: `Where should the project go? ${pc.dim(`(a new folder's name, or leave empty to use this folder: ${basename(process.cwd())})`)}`,
        placeholder: `${DEFAULT_DIR}, or empty for this folder`,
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
  if (state.kind === "existing") return addToExisting(args, target, interactive, language);
  const shown = relative(process.cwd(), target) || ".";

  // 3. A template, or the workflow on its own?
  const template = await chooseTemplate(args, interactive, "new");
  if (template && !NAME_RE.test(basename(target))) {
    fail(`${NAME_HINT}${shown === "." ? " Rename this folder, or give a new folder's name instead." : ""}`);
  }
  const { hasGit } = await checkTools(template !== null, interactive);

  // Git: the project is its own repository, unless it sits inside another one.
  const repo = hasGit ? enclosingRepo(target) : null;
  let gitPlan: "init" | "commit" | "skip" = "init";
  if (args["no-git"] || !hasGit) gitPlan = "skip";
  else if (repo && resolve(repo) === target) gitPlan = "commit";
  else if (repo) {
    const msg = `${shown} is inside another git repository (${repo}). The project won't get its own repository; that's usually not what you want for a project you'll push to GitHub.`;
    if (interactive) {
      const go = await ask(p.confirm({ message: `${msg}\n  Create it there anyway?`, initialValue: false }));
      if (!go) fail("Nothing was created. Run this from the folder where you keep your projects.");
    } else p.log.warn(msg);
    gitPlan = "skip";
  }
  if (!hasGit && !args["no-git"]) p.log.warn("git wasn't found: the project won't get a repository or a first commit.");

  // 4. VS Code extensions, then how many agents may build at once.
  const { code, extensions } = await chooseExtensions(args, template, interactive);
  const agents = await chooseAgents(args, interactive);

  // Summary and go.
  const starter = hasStarter(template?.pack ?? null);
  if (interactive) {
    p.note(
      [
        `${pc.dim("Template")}   ${template ? `${template.pack.label} · ${template.stack.label}` : "none: you choose the technology while planning"}`,
        `${pc.dim("Folder")}     ${shown === "." ? `this folder (${basename(target)})` : shown}`,
        `${pc.dim("Agents")}     talk to you in ${language === "sr" ? "Serbian" : "English"}`,
        `${pc.dim("Extensions")} ${extensions.length ? `${extensions.length} in VS Code` : "none"}`,
        `${pc.dim("Agents")}     up to ${agents} building at once ${pc.dim("(change later: update --agents <n>)")}`,
        `${pc.dim("Git")}        ${gitPlan === "init" ? "new repository + first commit" : gitPlan === "commit" ? "first commit" : "no"}`,
        ...(starter ? [`${pc.dim("Starter")}    the app is built after you approve the plan, in the layout it chose`] : []),
      ].join("\n"),
      "Ready to create your project",
    );
    const go = await ask(p.confirm({ message: "Create it?" }));
    if (!go) fail("Nothing was created.");
  }

  const ctx: Ctx = {
    target,
    parent: dirname(target),
    name: basename(target),
    core: loadPack("core"),
    pack: template?.pack ?? null,
    stackId: template?.stack.id ?? null,
    language,
    agents,
    installed: [],
    warnings: [],
  };
  // What was in the folder before (nothing, or only .git / .DS_Store), to undo a failed run exactly.
  const before = existsSync(target) ? new Set(readdirSync(target)) : null;
  const ext = extensions.length ? [extensionsStep(code!, extensions)] : [];
  // A template's starter app is built later, once the plan is approved (`setup`), in the layout the plan chose.
  const steps: Step[] = template
    ? [workflowStep("new"), skillsStep(), ...(starter ? [mcpStep()] : []), ...ext, manifestStep(VERSION)]
    : [workflowStep("new"), ...ext, manifestStep(VERSION)];
  if (gitPlan !== "skip") steps.push(commitStep(gitPlan === "init"));
  if (!interactive) {
    p.log.info(template ? `Creating a ${template.pack.label} (${template.stack.label}) in ${target}` : `Creating a project without a template in ${target}`);
  }
  await runSteps(ctx, steps, interactive, () => undoNewProject(target, before));

  for (const w of ctx.warnings) p.log.warn(w);

  p.outro(`${mint("Done.")} ${pc.bold(shown === "." ? "Your project" : shown)} is ready.`);
  const idea = args.idea?.trim();
  const prompt = idea ? `/plan-project ${idea}` : "/plan-project";
  printHandoff({
    prompt,
    hasClaude: Boolean(which("claude")),
    promptHint: [
      idea ? "Claude starts from your idea: it talks it through with you, then writes the plan." : "Claude asks you about your project, talks it through with you, then writes the plan.",
      starter
        ? "Once you approve the plan, it sets up the starter app."
        : template
          ? "Once you approve the plan, the agents build everything from it: there's no starter to clean up."
          : "Once you approve the plan, it sets the project up in the technology you chose.",
    ].join(" "),
    folder: shown === "." ? null : shown,
    commands: commandGroups(template !== null, false),
    guide: `${shown === "." ? "" : `${shown}/`}docs/agents/loxper/README.md`,
  });
}

/** Adds Loxper to a project that already exists, whatever it's built with, and hands over to /adopt-project. */
async function addToExisting(args: Args, target: string, interactive: boolean, language: Language): Promise<void> {
  await checkTools(false, interactive);
  const shown = relative(process.cwd(), target) || ".";
  // Said up front, not asked: the one confirmation comes after the summary ("Add it?").
  if (interactive) {
    p.log.info(`${shown === "." ? "This folder" : shown} already has files, so Loxper is added to it as an existing project. ${pc.dim("(For a new project instead, give a new folder's name.)")}`);
  }

  const template = await chooseTemplate(args, interactive, "existing");
  if (template) {
    await checkTools(true, interactive);
    // The one check Loxper makes about technology: a template's rules are written for its own kind of app.
    const packages = template.pack.appPackages ?? [];
    if (packages.length && !packages.some((pkg) => dependsOn(target, pkg))) {
      const names = packages.map((pkg) => ({ next: "Next.js", astro: "Astro" })[pkg] ?? pkg).join(" or ");
      const msg = `This doesn't look like ${/^[AEIOU]/.test(names) ? "an" : "a"} ${names} app (no ${packages.map((pkg) => `"${pkg}"`).join(" or ")} in package.json), and the ${template.pack.label} template's rules are written for one.`;
      if (!interactive && !args.force) fail(`${msg} Run it with --no-template instead (or pass --force).`);
      if (interactive && !(await ask(p.confirm({ message: `${msg}\n  Add them anyway?`, initialValue: false }), "Cancelled. Nothing changed."))) {
        fail("Nothing changed. Run it again and choose no template: /adopt-project sets up rules that fit your code.");
      }
    }
  }

  // A clean tree makes `git status` show exactly what Loxper adds.
  const status = tryRunSync("git", ["status", "--porcelain"], target);
  if (status === null) {
    const msg = "This project isn't in a git repository, so there's no diff to review what Loxper adds. Run `git init` and commit first.";
    if (!interactive && !args.force) fail(`${msg} (Or pass --force.)`);
    if (interactive && !(await ask(p.confirm({ message: `${msg}\n  Go on anyway?`, initialValue: false }), "Cancelled. Nothing changed."))) {
      fail("Nothing changed.");
    }
  } else if (status !== "" && !args.force) {
    const msg = "You have uncommitted changes. Commit or stash them first, so `git status` shows exactly what Loxper adds.";
    if (!interactive) fail(`${msg} (Or pass --force.)`);
    if (!(await ask(p.confirm({ message: `${msg}\n  Go on anyway?`, initialValue: false }), "Cancelled. Nothing changed."))) fail("Nothing changed.");
  }

  const { code, extensions } = await chooseExtensions(args, template, interactive);
  const agents = await chooseAgents(args, interactive);
  if (interactive) {
    p.note(
      [
        "Adds        the Loxper workflow (.claude/, AGENTS.md, CLAUDE.md, docs/)",
        template
          ? `Template    ${template.pack.label} (${template.stack.label}): its rules and skills${hasStarter(template.pack) ? ", never its starter app" : ""}`
          : "Template    none: /adopt-project sets up rules and checks that fit your code",
        "Keeps       every file you already have; your code isn't touched",
        `Extensions  ${extensions.length ? `${extensions.length} in VS Code` : "none"}`,
        `Agents      up to ${agents} building at once`,
        `Agents      talk to you in ${language === "sr" ? "Serbian" : "English"}`,
        "Git         nothing is committed: you review the changes first",
      ].join("\n"),
      "Ready to add Loxper",
    );
    const go = await ask(p.confirm({ message: "Add it?" }), "Cancelled. Nothing changed.");
    if (!go) fail("Nothing changed.");
  }

  const ctx: Ctx = {
    target,
    parent: dirname(target),
    name: basename(target),
    core: loadPack("core"),
    pack: template?.pack ?? null,
    stackId: template?.stack.id ?? null,
    language,
    agents,
    installed: [],
    warnings: [],
  };
  if (!interactive) p.log.info(`Adding Loxper to the project in ${target}${template ? ` (${template.stack.label} template)` : ""}`);
  await runSteps(
    ctx,
    [
      workflowStep("existing"),
      ...(template ? [skillsStep(), ...(hasStarter(template.pack) ? [mcpStep()] : [])] : []),
      ...(extensions.length ? [extensionsStep(code!, extensions)] : []),
      manifestStep(VERSION),
    ],
    interactive,
  );
  for (const w of ctx.warnings) p.log.warn(w);

  p.outro(`${mint("Done.")} Loxper is added to ${pc.bold(shown === "." ? "this project" : shown)}.`);
  printHandoff({
    first: [["Review what Loxper added, then commit it", shown === "." ? "git status" : `git -C ${shown} status`]],
    prompt: "/adopt-project",
    hasClaude: Boolean(which("claude")),
    promptHint: "Claude reads the code, writes the docs as the project is today, lists the gaps and asks how far to align.",
    folder: shown === "." ? null : shown,
    commands: commandGroups(template !== null, true),
    guide: `${shown === "." ? "" : `${shown}/`}docs/agents/loxper/README.md`,
  });
}

/** What you can do once the project is set up, in the order you'll need it. */
function commandGroups(template: boolean, existing: boolean): { title: string; items: [string, string][] }[] {
  return [
    {
      title: "Plan",
      items: [
        existing
          ? ["/plan-project <what's next>", "plan what you want to build next: questions, docs, milestones"]
          : ["/plan-project", "plan the project with you: questions, docs, milestones"],
        ["/plan-milestone M01", "split a milestone into tasks, after the plan is approved"],
        ["/plan-status", "where everything stands and what to run next"],
      ],
    },
    {
      title: "Build",
      items: [
        ["/autopilot M01", "build a whole milestone on its own: each task built, checked, fixed, committed"],
        ["/implement T001", "build one task, to follow along step by step"],
      ],
    },
    {
      title: "Check",
      items: [
        ["/verify-milestone M01", "check a milestone as a whole, then the QA agent (autopilot runs it by itself)"],
        ["/qa M01", "you try what was built, with step-by-step instructions"],
      ],
    },
    {
      title: "In the terminal",
      items: [
        ...(template
          ? ([["pnpm dev", existing ? "run the app" : "run the app, once /plan-project has set it up"]] as [string, string][])
          : []),
        ["node .claude/tooling/plan-view/server.mjs", "watch the agents build a milestone, live"],
        ["npx create-loxper@latest update", "take a newer Loxper workflow into the project"],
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
    p.log.warn(`Some of what was created couldn't be removed. Delete ${before === null ? "the folder" : "the new files in"} ${target} by hand before running this again.`);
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
  if (!found) fail(`${shown} isn't a ${BRAND} project (no ${MANIFEST_PATH}). Create one first: ${RUN}`);
  const manifest = found.manifest;
  if (found.legacy) {
    fail(
      `This project was set up with ${LEGACY.brand} ${manifest.loxper}. Build its starter app with that version:\n` +
        `  npx --yes ${LEGACY.package}@${manifest.loxper} setup --yes\n` +
        `or bring the project over to ${BRAND} first: ${RUN} update`,
    );
  }
  if (!manifest.type || !manifest.stack) {
    fail("This project has no template, so there's no starter app to set up: M01 Foundation sets it up in the technology the plan chose.");
  }
  if (!hasStarter(loadPack(manifest.type))) {
    fail(`The ${loadPack(manifest.type).label} template has no starter app: once you approve the plan, /plan-project prepares an empty project and the agents build everything from the plan.`);
  }
  if (existsSync(join(target, "package.json"))) {
    fail("The app is already set up here (package.json exists). To refresh the stack, run /setup-project in Claude Code.");
  }
  if (compareVersions(manifest.loxper, VERSION) > 0) {
    fail(`This project uses ${BRAND} ${manifest.loxper}, newer than the one running (${VERSION}). Run: npx ${PACKAGE}@${manifest.loxper} setup`);
  }
  if (manifest.loxper !== VERSION) {
    p.log.warn(`This project's workflow is ${BRAND} ${manifest.loxper}, and this is ${VERSION}: the starter app comes from ${VERSION}.`);
  }
  if (!NAME_RE.test(basename(target))) fail(NAME_HINT.replace("for the folder name", "for the project folder's name"));
  const pack = loadPack(manifest.type);
  const stack = pack.stacks?.find((s) => s.id === manifest.stack);
  if (!stack) fail(`Unknown stack "${manifest.stack}" for ${pack.label}.`);
  await checkTools(true, interactive);

  // A clean tree: the starter app becomes one commit of its own, the project's clean baseline.
  const status = args["no-git"] ? null : tryRunSync("git", ["status", "--porcelain"], target);
  if (status && !args.force) fail("You have uncommitted changes. Commit them first (the approved plan, for example), so the starter app is a commit of its own (or pass --force).");
  if (interactive) {
    p.note(
      [
        `${pc.dim("Builds")}   the ${stack.label} starter app: one plain page, Loxper's structure, Supabase clients, env check, logger`,
        `${pc.dim("Then")}     records the installed versions in Tech.md and runs the checks`,
        `${pc.dim("Git")}      ${status === "" ? `one commit: "${STARTER_COMMIT}"` : "no commit"}`,
      ].join("\n"),
      "Set up the starter app",
    );
    const go = await ask(p.confirm({ message: "Set it up?" }), "Cancelled. Nothing changed.");
    if (!go) fail("Nothing changed.");
  }

  const ctx: Ctx = {
    target,
    parent: dirname(target),
    name: basename(target),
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
  if (!interactive) p.log.info(`Setting up the ${stack.label} starter app in ${target}`);
  await runSteps(ctx, steps, interactive, undo);
  for (const w of ctx.warnings) p.log.warn(w);
  p.outro(`${mint("Done.")} The starter app is set up${status === "" ? " and committed" : ""}. Back in Claude Code, /plan-project goes on with the prerequisites.`);
}

async function update(args: Args, dirArg: string | undefined, interactive: boolean): Promise<void> {
  const target = resolve(dirArg ?? ".");
  const shown = relative(process.cwd(), target) || ".";
  const found = findProject(target);
  if (!found) {
    fail(`${shown} isn't a ${BRAND} project (no ${MANIFEST_PATH}). To add ${BRAND} to it, run: ${RUN} ${shown}`);
  }
  const { manifest, legacy } = found;
  if (compareVersions(manifest.loxper, VERSION) > 0) {
    fail(`This project uses ${BRAND} ${manifest.loxper}, newer than the one running (${VERSION}). Run: ${RUN} update`);
  }
  if (found.stale) {
    p.log.warn(`${shown} has both ${PROJECT_DIR}/ and ${LEGACY.dir}/. ${PROJECT_DIR}/ is used; ${LEGACY.dir}/ is a leftover from ${LEGACY.brand}: delete it once you've merged anything in ${LEGACY.dir}/incoming/.`);
  }
  if (args["no-template"] || args.type || args.stack) {
    const to = await chooseTemplate(args, false, "existing");
    if (legacy) {
      fail(
        to
          ? `This project was set up with ${LEGACY.brand} ${manifest.loxper}. Bring it over to ${BRAND} first: ${RUN} update`
          : `This project was set up with ${LEGACY.brand} ${manifest.loxper}. Drop the template with that version:\n` +
              `  npx --yes ${LEGACY.package}@${manifest.loxper} update --no-template --yes\n` +
              `or bring the project over to ${BRAND} first: ${RUN} update`,
      );
    }
    // The template's files come from this version, so the rest of the workflow must be on it too.
    if (to && manifest.loxper !== VERSION) fail(`This project's workflow is ${BRAND} ${manifest.loxper}, and this is ${VERSION}. Run ${RUN} update first, commit, then change the template.`);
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
    p.outro(
      `${args["dry-run"] ? "Would set" : "Set"} the agent limit to ${agents}: /autopilot runs up to ${agents} agents at once.` +
        (legacy ? `\n${pc.dim(`This is a ${LEGACY.brand} project: \`${RUN} update\` brings it over to ${BRAND}.`)}` : ""),
    );
    return;
  }
  const pack = manifest.type ? loadPack(manifest.type) : null;
  const packs = projectPacks(manifest.type, manifest.language);
  p.log.info(`${shown}: ${legacy ? LEGACY.brand : BRAND} ${manifest.loxper} → ${BRAND} ${VERSION} (${pack ? pack.label : "no template"})`);

  // A Loxper project: its folder moves to .loxper/ as part of this update.
  const scan = legacy ? scanLegacy(target) : null;
  if (scan && scan.strayNew.length) {
    fail(`${PROJECT_DIR}/ already exists here and holds ${scan.strayNew.join(", ")}. Move that out of the way, then run update again.`);
  }
  if (scan && scan.pending.length && !args.force) {
    fail(
      `${LEGACY.dir}/incoming/ still holds ${scan.pending.length} file${scan.pending.length === 1 ? "" : "s"} from an earlier update that you haven't merged:\n` +
        scan.pending.slice(0, 8).map((f) => `  ${f}`).join("\n") +
        `\nMerge them into your files (or delete them), commit, then run update again. --force goes on and drops them.`,
    );
  }

  const plan = planUpdate(target, manifest, packs);
  const ctx: Ctx = {
    target,
    parent: dirname(target),
    name: basename(target),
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
    p.outro(`${pc.green("Already up to date.")} Nothing in your workflow files changes in ${VERSION}.`);
    return;
  }

  const files = (l: string[]) => `${l.length} file${l.length === 1 ? "" : "s"}`;
  const list = (paths: string[], max = 8) =>
    paths.slice(0, max).map((f) => `  ${f}`).join("\n") + (paths.length > max ? `\n  … and ${paths.length - max} more` : "");
  const lines = [
    scan ? `${pc.green("Moves")}     ${LEGACY.dir}/ → ${PROJECT_DIR}/ (${LEGACY.brand} is ${BRAND} now)` : "",
    ...plan.moves.map((m) => `${pc.green("Moves")}     ${m.from} → ${m.to}`),
    scan?.prettierLines.length ? `${pc.green("Changes")}   .prettierignore: ${scan.prettierLines.join(", ")} → the new folder names` : "",
    scan?.pending.length ? `${pc.yellow("Drops")}     ${files(scan.pending)} in ${LEGACY.dir}/incoming/ you hadn't merged (--force)` : "",
    plan.update.length ? `${pc.green("Updated")}   ${files(plan.update)} you hadn't changed` : "",
    plan.add.length ? `${pc.green("Added")}     ${files(plan.add)}, new in this version` : "",
    plan.remove.length ? `${pc.yellow("Removed")}   ${files(plan.remove)} this version no longer has\n${list(plan.remove)}` : "",
    plan.merge.length
      ? `${pc.yellow("To merge")}  ${files(plan.merge)} you edited that this version also changed:\n${list(plan.merge)}\n  The new versions go to ${INCOMING_DIR}/; yours stay as they are.`
      : "",
    plan.keep.length ? `${pc.dim("Kept")}      ${files(plan.keep)} with your edits, unchanged in this version` : "",
    plan.deleted.length ? `${pc.dim("Skipped")}   ${files(plan.deleted)} you deleted` : "",
    skills.length ? `${pc.green("Skills")}    reinstall at the pinned versions: ${skills.join(", ")}` : "",
  ].filter(Boolean);
  p.note(lines.join("\n"), args["dry-run"] ? "What the update would do" : "What the update will do");
  if (args["dry-run"]) {
    p.outro("Dry run: nothing changed.");
    return;
  }

  // A clean tree makes `git diff` show exactly what the update changed.
  const status = tryRunSync("git", ["status", "--porcelain"], target);
  if (status === null) p.log.warn("This project isn't a git repository: there's no diff to review the update with.");
  else if (status !== "" && !args.force) {
    fail("You have uncommitted changes. Commit or stash them first, so `git diff` shows exactly what the update changed (or pass --force).");
  }
  if (interactive) {
    const go = await ask(p.confirm({ message: "Update the workflow files?" }), "Cancelled. Nothing changed.");
    if (!go) fail("Nothing changed.");
  }

  if (legacy) {
    migrateLegacy(target);
    p.log.success(`Moved ${LEGACY.dir}/ to ${PROJECT_DIR}/`);
  }
  applyUpdate(target, manifest, packs, plan, VERSION);
  p.log.success(`Workflow files updated to ${VERSION}`);
  if (skills.length) {
    await checkTools(true, interactive);
    await runSteps(
      ctx,
      [{ title: "Reinstall agent skills", run: (c) => installVendorSkills(c, skills) }],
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
      p.log.warn(`These files you edited still name ${LEGACY.dir}/, ${LEGACY.package} or docs/agents/specpilot/: ${old.join(", ")}. Their new versions are in ${INCOMING_DIR}/ or already match; merge them.`);
    }
    if (scan?.sidecars.length) p.log.warn(`${scan.sidecars.join(" and ")}: old copies from when ${LEGACY.brand} was added. Delete them once you've merged what you need.`);
  }
  p.note(
    [
      "git diff                 review what changed",
      plan.merge.length ? `${INCOMING_DIR}/   merge each file into yours, then delete the folder` : "",
      legacy || plan.add.length ? `git add -A && git commit -m "Update ${BRAND} to ${VERSION}"` : `git commit -am "Update ${BRAND} to ${VERSION}"`,
    ]
      .filter(Boolean)
      .join("\n"),
    "Next steps",
  );
  p.outro(`${pc.green("Done.")} Your code, docs and settings weren't touched.`);
}

/**
 * Changes the template of a project that has no app yet: to another one, or to none. Planning runs it when the
 * idea fits a different template than the project started with (a website started as a web app), or none at all.
 * Files of the old template nobody changed go, the new one's come in, and the project's docs start from its versions.
 */
async function changeTemplate(args: Args, target: string, manifest: Manifest, to: Template, interactive: boolean): Promise<void> {
  const name = to ? `the ${to.pack.label} template` : "no template";
  if ((manifest.type ?? null) === (to?.pack.id ?? null)) fail(to ? `This project already uses ${name}.` : "This project has no template already.");
  if (existsSync(join(target, "package.json"))) {
    fail(
      manifest.type
        ? `The app is already set up here (package.json exists), so the template can't be ${to ? "changed" : "dropped"}: its rules describe this code. Start a new project ${to ? `with ${name}` : "without a template"} instead.`
        : `There's already an app here (package.json exists), so ${name} can't be added now. Start a new project with it instead.`,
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

  p.note(
    [
      old ? `${pc.yellow("Removes")}   the ${old.label} template's files you haven't changed (${plan.remove.length}) and its agent skills (${vendorSkills.length})${hasStarter(old) ? ", and its MCP server" : ""}` : "",
      to ? `${pc.green("Adds")}      the ${to.pack.label} template's files (${plan.add.length}) and its agent skills` : "",
      plan.update.length ? `${pc.green("Replaces")}  ${plan.update.length} with the version for ${to ? "this template" : "projects without a template"} (CLAUDE.md, rules)` : "",
      reset.length ? `${pc.green("Resets")}    ${reset.join(", ")} to ${to ? "this template's version" : "the blank template: the technology is chosen while planning"}` : "",
      yours.length ? `${pc.dim("Keeps")}     what you edited: ${yours.join(", ")}${to ? `\n          (this template's versions go to ${INCOMING_DIR}/, to merge)` : ""}` : "",
      `${pc.dim("Keeps")}     your discovery notes and plan (docs/discovery/, docs/plan/)`,
    ]
      .filter(Boolean)
      .join("\n"),
    args["dry-run"] ? `What changing to ${name} would do` : to ? `Change to ${name}` : "Drop the template",
  );
  if (args["dry-run"]) return void p.outro("Dry run: nothing changed.");
  const status = tryRunSync("git", ["status", "--porcelain"], target);
  if (status && !args.force) fail("You have uncommitted changes. Commit them first, so `git diff` shows exactly what changed (or pass --force).");
  if (interactive && !(await ask(p.confirm({ message: to ? `Change to ${name}?` : "Drop the template?", initialValue: false }), "Cancelled. Nothing changed."))) fail("Nothing changed.");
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
      name: basename(target),
      core: loadPack("core"),
      pack: to.pack,
      stackId: to.stack.id,
      language: manifest.language ?? "en",
      installed: [],
      warnings: [],
    };
    await runSteps(ctx, [skillsStep(), ...(hasStarter(to.pack) ? [mcpStep()] : [])], interactive);
    for (const w of ctx.warnings) p.log.warn(w);
  }
  p.log.success(to ? `This project uses ${name} now.` : "The template is dropped: this is a project without a template now.");
  p.note(
    [
      "git diff                 review what changed",
      to ? `git add -A && git commit -m "Change to ${name}"` : 'git commit -am "Drop the template"',
      merge.length ? `${INCOMING_DIR}/   merge each file into yours, then delete the folder` : "",
      "",
      to
        ? "Then restart Claude Code (it loads the new rules and skills) and run /plan-project: it goes on from where you were."
        : "Then, in Claude Code: /plan-project goes on and chooses the technology with you.",
    ]
      .filter((l, i, all) => l !== "" || all[i - 1] !== "")
      .join("\n"),
    "Next steps",
  );
  p.outro(`${mint("Done.")}`);
}

/** Takes the Loxper workflow out of a project: only the files it added that nobody changed. */
async function remove(args: Args, dirArg: string | undefined, interactive: boolean): Promise<void> {
  const target = resolve(dirArg ?? ".");
  const shown = relative(process.cwd(), target) || ".";
  const found = findProject(target);
  if (!found) fail(`${shown} isn't a ${BRAND} project (no ${MANIFEST_PATH}). There's nothing to remove.`);
  const manifest = found.manifest;
  const folders = [found.dir, ...(found.stale ? [LEGACY.dir] : [])].map((d) => `${d}/`).join(" and ");
  const plan = planRemove(target, manifest);
  const list = (paths: string[], max = 8) =>
    paths.slice(0, max).map((f) => `  ${f}`).join("\n") + (paths.length > max ? `\n  … and ${paths.length - max} more` : "");
  const vendorSkills = manifest.type ? (loadPack(manifest.type).vendorSkills ?? []).flatMap((g) => g.skills) : [];
  p.note(
    [
      `${pc.red("Removes")}   ${plan.remove.length} files ${BRAND} added that you haven't changed, and ${folders}`,
      plan.keep.length ? `${pc.dim("Keeps")}     ${plan.keep.length} of them that you changed:\n${list(plan.keep)}` : "",
      `${pc.dim("Keeps")}     your code, and what you and the agents wrote: the filled-in docs, docs/plan/, docs/discovery/`,
      vendorSkills.length ? `${pc.dim("Keeps")}     the template's agent skills in .claude/skills/ (${vendorSkills.join(", ")}): delete them if you don't use them` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    args["dry-run"] ? "What removing Loxper would do" : "What removing Loxper does",
  );
  if (args["dry-run"]) {
    p.outro("Dry run: nothing changed.");
    return;
  }
  // A clean tree makes `git status` show exactly what was removed, and git can bring it back.
  const status = tryRunSync("git", ["status", "--porcelain"], target);
  if (status === null && !args.force) fail("This project isn't in a git repository, so nothing could bring the files back. Pass --force to remove them anyway.");
  if (status && !args.force) fail("You have uncommitted changes. Commit or stash them first, so `git status` shows exactly what was removed (or pass --force).");
  if (interactive) {
    const go = await ask(p.confirm({ message: "Remove Loxper from this project?", initialValue: false }), "Cancelled. Nothing changed.");
    if (!go) fail("Nothing changed.");
  }
  applyRemove(target, plan, [...(loadPack("core").gitignore ?? []), "!.env.example"]);
  p.log.success(`Removed ${plan.remove.length} files and ${folders}`);
  p.note(["git status               review what was removed", 'git commit -am "Remove Loxper"', "", pc.dim("Changed your mind? git checkout . brings it all back.")].join("\n"), "Next steps");
  p.outro(`${mint("Done.")} Loxper is removed; your code wasn't touched.`);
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
  const latest = latestVersion();
  const subtitle = {
    create: "Spec-driven agentic development, set up in a minute",
    setup: "Build the starter app the plan was approved for",
    update: "Update the Loxper workflow in a project",
    remove: "Remove the Loxper workflow from a project",
  }[command];
  await intro(VERSION, subtitle, interactive && command === "create");
  p.intro(violet({ create: "Set up a project", setup: "Starter app", update: "Update", remove: "Remove" }[command]));

  // An older copy cached by npx: say so, before anything is set up with it.
  const newest = await latest;
  if (newest && compareVersions(newest, VERSION) > 0) {
    p.log.warn(
      `${BRAND} ${newest} is out, and this is ${VERSION}. For the newest, stop here (Ctrl+C) and run:\n` +
        sky(`${RUN}${command === "create" ? "" : ` ${command}`}`),
    );
  }

  // Git first, before any question. --no-git (a new project without a repository) and --force skip it.
  if (!args["no-git"] && !args.force) await ensureGit(interactive);

  if (command === "setup") return setup(args, positionals[1], interactive);
  if (command === "update") return update(args, positionals[1], interactive);
  if (command === "remove") return remove(args, positionals[1], interactive);
  return create(args, positionals[0], interactive);
}

main().catch((e) => {
  const log = saveTranscript();
  p.cancel(`Something went wrong: ${e?.stack ?? e}\nFull log: ${log}`);
  process.exit(1);
});
