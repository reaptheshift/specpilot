#!/usr/bin/env node
import * as p from "@clack/prompts";
import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import pc from "picocolors";
import type { Ctx, Step } from "./context.js";
import { findVSCode } from "./editors.js";
import { loadPack, loadProjectTypes, MANIFEST_PATH, PACKAGE_ROOT, readManifest, recommendedExtensions, type Pack, type Stack } from "./packs.js";
import { DEFAULT_DIR, defaultStack, questionsForAgents, stackOptions, templateOptions, typeOptions } from "./questions.js";
import { saveTranscript, tail, tryRunSync, which } from "./run.js";
import {
  checksStep,
  commitStep,
  extensionsStep,
  manifestStep,
  skillsStep,
  stackDocsStep,
  stackModule,
  workflowStep,
} from "./steps.js";
import { applyUpdate, hasChanges, INCOMING_DIR, planUpdate } from "./update.js";

const VERSION: string = JSON.parse(readFileSync(join(PACKAGE_ROOT, "package.json"), "utf8")).version;

const HELP = `
${pc.bold("create-specpilot")} ${pc.dim(`v${VERSION}`)}: start a project set up for spec-driven, agentic development in Claude Code.

${pc.bold("Usage")}
  npx create-specpilot@latest                    asks you everything
  npx create-specpilot@latest <directory> [options]
  npx create-specpilot@latest .                  add Specpilot to the existing project you're in
  npx create-specpilot@latest update [directory] take this version's workflow into a project

${pc.bold("Options")}
  --no-template          start without a template: any language or framework, chosen while planning
                         (the default when adding Specpilot to an existing project)
  --type <id>            a template: web-app (mobile-app and website are coming soon)
  --stack <id>           the template's stack: nextjs-supabase (the only one for web-app today)
  --extensions <list>    VS Code extensions to install: all (default) | none | comma-separated ids
  --start <how>          after setup: claude (open Claude Code: /plan-project, or /adopt-project
                         for an existing project) | later
  --idea <text>          a sentence about your app, passed to /plan-project with --start claude
  --no-git               don't create a git repository or the first commit
  -y, --yes              don't ask: use the flags and the defaults (for agents and scripts)
  --questions            print the questions as JSON, for an agent that asks them itself
  -v, --version          print the version
  -h, --help             print this help

${pc.bold("Update options")}
  --dry-run              show what would change, change nothing
  --force                go ahead with uncommitted changes or without git (update, or adding to
                         an existing project)

${pc.bold("Examples, without prompts")}
  npx create-specpilot@latest my-app --type web-app --stack nextjs-supabase --yes
  npx create-specpilot@latest my-tool --no-template --yes
  npx create-specpilot@latest . --extensions none --yes        (in an existing project)
`;

const IGNORABLE = new Set([".DS_Store", "Thumbs.db", ".git"]);
const NAME_RE = /^[a-z0-9][a-z0-9._-]*$/;

type TargetState = { kind: "new" } | { kind: "existing" } | { kind: "invalid"; reason: string };

function inspectTarget(target: string): TargetState {
  const root = PACKAGE_ROOT.replace(/[\\/]$/, "");
  if (target === root || target.startsWith(root + sep)) {
    return { kind: "invalid", reason: "That's inside Specpilot's own folder. Create your project somewhere else." };
  }
  if (!existsSync(target)) return newFolder(target);
  if (!statSync(target).isDirectory()) return { kind: "invalid", reason: `${target} is a file, not a folder.` };
  if (existsSync(join(target, MANIFEST_PATH))) {
    return { kind: "invalid", reason: "That's already a Specpilot project. To take a newer workflow into it, run: npx create-specpilot@latest update" };
  }
  const entries = readdirSync(target).filter((e) => !IGNORABLE.has(e));
  return entries.length === 0 ? newFolder(target) : { kind: "existing" };
}

function newFolder(target: string): TargetState {
  return NAME_RE.test(basename(target))
    ? { kind: "new" }
    : { kind: "invalid", reason: "Use lowercase letters, digits, '-', '_' or '.' for the folder name (it becomes the package name), e.g. my-app." };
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

async function ask<T>(prompt: Promise<T>, onCancel = "Cancelled. Nothing was created."): Promise<Exclude<T, symbol>> {
  const value = await prompt;
  if (p.isCancel(value)) {
    p.cancel(onCancel);
    process.exit(0);
  }
  return value as Exclude<T, symbol>;
}

async function runSteps(ctx: Ctx, steps: Step[], interactive: boolean): Promise<void> {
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
      const output = e?.output ? `\n${pc.dim(tail(e.output))}` : "";
      if (spin) spin.error(`${step.title}: failed`);
      if (step.required) {
        const log = saveTranscript();
        fail(`${step.title} failed: ${e?.message ?? e}${output}\n\nFull log: ${log}`);
      }
      if (!spin) p.log.warn(`${step.title}: failed`);
      ctx.warnings.push(`${step.title} failed: ${e?.message ?? e}${output}`);
    }
  }
}

function launchClaude(target: string, prompt: string): Promise<number> {
  return new Promise((done) => {
    const child = spawn("claude", [prompt], { cwd: target, stdio: "inherit", shell: process.platform === "win32" });
    child.on("close", (code) => done(code ?? 0));
    child.on("error", () => done(1));
  });
}

/** Node always; pnpm only for a template, which installs packages with it. */
function checkTools(template: boolean): { hasGit: boolean } {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 20 || (major === 20 && minor < 12)) fail(`Specpilot needs Node.js 20.12 or newer (you have ${process.versions.node}).`);
  if (template && !which("pnpm")) fail("The template uses pnpm. Install it with `corepack enable pnpm` (or `npm install -g pnpm`), then run this again.");
  return { hasGit: Boolean(which("git")) };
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
  if (pack.status !== "available") fail(`${pack.label} is coming soon. Today Specpilot's templates build: ${available.map((t) => t.label).join(", ")}.`);
  const stackId: string =
    args.stack ??
    (interactive
      ? await ask(p.select({ message: "Which stack?", options: stackOptions(pack), initialValue: defaultStack(pack) }))
      : defaultStack(pack)!);
  const stack = pack.stacks?.find((s) => s.id === stackId);
  if (!stack || stack.status !== "available") fail(`Unknown stack "${stackId}" for ${pack.label}. Available: ${defaultStack(pack)}.`);
  return { pack, stack };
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
  "no-template"?: boolean;
  type?: string;
  stack?: string;
  extensions?: string;
  start?: string;
  idea?: string;
  "no-git"?: boolean;
  yes?: boolean;
  "dry-run"?: boolean;
  force?: boolean;
};

async function create(args: Args, dirArg: string | undefined, interactive: boolean): Promise<void> {
  // A folder that already has files is an existing project: add Specpilot to it.
  if (dirArg && inspectTarget(resolve(dirArg)).kind === "existing") return addToExisting(args, resolve(dirArg), interactive);
  // Run with no folder inside a project's own repository: offer to add Specpilot to it, not to nest a new one.
  if (!dirArg && interactive && isRepoRoot(process.cwd()) && inspectTarget(process.cwd()).kind === "existing") {
    const where = await ask(
      p.select({
        message: `You're in ${basename(process.cwd())}, a project with files. What do you want to do?`,
        options: [
          { value: "existing", label: `Add Specpilot to ${basename(process.cwd())}`, hint: "your code isn't touched" },
          { value: "new", label: "Create a new project in a folder inside it" },
        ],
      }),
    );
    if (where === "existing") return addToExisting(args, process.cwd(), interactive, true);
  }

  // 1. A template, or the workflow on its own?
  const template = await chooseTemplate(args, interactive, "new");
  const { hasGit } = checkTools(template !== null);

  // 3. Where?
  let dirInput = dirArg;
  if (!dirInput) {
    if (!interactive) fail(`Give the project folder as the first argument, e.g. npx create-specpilot@latest ${DEFAULT_DIR} --yes`);
    dirInput = await ask(
      p.text({
        message: "What should the project folder be called?",
        placeholder: DEFAULT_DIR,
        defaultValue: DEFAULT_DIR,
        validate: (v) => {
          const state = inspectTarget(resolve(v || DEFAULT_DIR));
          if (state.kind === "existing") return "That folder already has files. To add Specpilot to it, run this inside it: npx create-specpilot@latest .";
          return state.kind === "invalid" ? state.reason : undefined;
        },
      }),
    );
  }
  const target = resolve(dirInput || DEFAULT_DIR);
  const state = inspectTarget(target);
  if (state.kind === "invalid") fail(state.reason);
  if (state.kind === "existing") return addToExisting(args, target, interactive);
  const shown = relative(process.cwd(), target) || ".";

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

  // 4. VS Code extensions.
  const { code, extensions } = await chooseExtensions(args, template, interactive);

  // Summary and go.
  if (interactive) {
    p.note(
      [
        `${pc.dim("Template")}   ${template ? `${template.pack.label} · ${template.stack.label}` : "none: you choose the technology while planning"}`,
        `${pc.dim("Folder")}     ${shown}`,
        `${pc.dim("Extensions")} ${extensions.length ? `${extensions.length} in VS Code` : "none"}`,
        `${pc.dim("Git")}        ${gitPlan === "init" ? "new repository + first commit" : gitPlan === "commit" ? "first commit" : "no"}`,
      ].join("\n"),
      template ? "Ready to create your starter project" : "Ready to create your project",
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
    installed: [],
    warnings: [],
  };
  const ext = extensions.length ? [extensionsStep(code!, extensions)] : [];
  const steps: Step[] = template
    ? [
        ...stackModule(template.stack.id).scaffold,
        workflowStep("new"),
        stackDocsStep(template.stack.id),
        skillsStep(),
        ...ext,
        checksStep(),
        manifestStep(VERSION),
      ]
    : [workflowStep("new"), ...ext, manifestStep(VERSION)];
  if (gitPlan !== "skip") steps.push(commitStep(gitPlan === "init"));
  if (!interactive) {
    p.log.info(template ? `Creating a ${template.pack.label} (${template.stack.label}) in ${target}` : `Creating a project without a template in ${target}`);
  }
  await runSteps(ctx, steps, interactive);

  for (const w of ctx.warnings) p.log.warn(w);

  const cd = shown === "." ? [] : [`cd ${shown.includes(" ") ? `"${shown}"` : shown}`];
  p.note(
    [
      ...cd,
      `code .                   ${pc.dim("open it in VS Code, then Claude Code")}`,
      template
        ? `/plan-project <idea>     ${pc.dim("in Claude Code: plan the app with you")}`
        : `/plan-project <idea>     ${pc.dim("in Claude Code: plan it with you, the technology included")}`,
      ...(template ? [`pnpm dev                 ${pc.dim("after .env.local is filled in")}`] : []),
      "",
      pc.dim("How the workflow runs: docs/agents/specpilot/README.md"),
    ].join("\n"),
    "Next steps",
  );

  // 5. Start planning.
  const hasClaude = Boolean(which("claude"));
  const keepNote = "Your project is ready. Open it in Claude Code whenever you like.";
  const start: string =
    args.start ??
    (interactive
      ? await ask(
          p.select({
            message: "How do you want to start?",
            options: [
              {
                value: "claude",
                label: "Start planning in Claude Code",
                hint: hasClaude ? "opens Claude Code here and runs /plan-project" : "Claude Code isn't installed: claude.com/claude-code",
                disabled: !hasClaude,
              },
              { value: "visual", label: "Plan visually", hint: "coming soon", disabled: true },
              { value: "later", label: "I'll start later" },
            ],
            initialValue: hasClaude ? "claude" : "later",
          }),
          keepNote,
        )
      : "later");

  if (start === "claude") {
    if (!hasClaude) fail("Claude Code isn't installed. Get it at https://claude.com/claude-code, then run `claude` in your project.");
    const idea: string =
      args.idea ??
      (interactive
        ? await ask(
            p.text({
              message: `Describe your ${template ? "app" : "project"} in a sentence or two (or leave empty and tell Claude there)`,
              placeholder: "A booking app for hair salons: clients book online, owners manage the calendar",
              defaultValue: "",
            }),
            keepNote,
          )
        : "");
    p.outro(`Opening Claude Code in ${shown}…`);
    process.exit(await launchClaude(target, idea.trim() ? `/plan-project ${idea.trim()}` : "/plan-project"));
  }
  p.outro(`${pc.green("Done.")} Happy building.`);
}

/** Adds Specpilot to a project that already exists, whatever it's built with, and hands over to /adopt-project. */
async function addToExisting(args: Args, target: string, interactive: boolean, confirmed = false): Promise<void> {
  checkTools(false);
  const shown = relative(process.cwd(), target) || ".";
  if (interactive && !confirmed) {
    const go = await ask(
      p.confirm({ message: `${shown === "." ? "This folder" : shown} already has files. Add Specpilot to this existing project?` }),
      "Cancelled. Nothing changed.",
    );
    if (!go) fail("Nothing changed. To start a new project, give a new folder name: npx create-specpilot@latest my-app");
  }

  const template = await chooseTemplate(args, interactive, "existing");
  if (template) {
    checkTools(true);
    // The one check Specpilot makes about technology: the only template today is for Next.js apps.
    if (template.stack.id === "nextjs-supabase" && !dependsOn(target, "next")) {
      const msg = `This doesn't look like a Next.js app (no "next" in package.json), and the ${template.stack.label} template's rules are written for one.`;
      if (!interactive && !args.force) fail(`${msg} Run it with --no-template instead (or pass --force).`);
      if (interactive && !(await ask(p.confirm({ message: `${msg}\n  Add them anyway?`, initialValue: false }), "Cancelled. Nothing changed."))) {
        fail("Nothing changed. Run it again and choose no template: /adopt-project sets up rules that fit your code.");
      }
    }
  }

  // A clean tree makes `git status` show exactly what Specpilot adds.
  const status = tryRunSync("git", ["status", "--porcelain"], target);
  if (status === null) {
    const msg = "This project isn't in a git repository, so there's no diff to review what Specpilot adds. Run `git init` and commit first.";
    if (!interactive && !args.force) fail(`${msg} (Or pass --force.)`);
    if (interactive && !(await ask(p.confirm({ message: `${msg}\n  Go on anyway?`, initialValue: false }), "Cancelled. Nothing changed."))) {
      fail("Nothing changed.");
    }
  } else if (status !== "" && !args.force) {
    const msg = "You have uncommitted changes. Commit or stash them first, so `git status` shows exactly what Specpilot adds.";
    if (!interactive) fail(`${msg} (Or pass --force.)`);
    if (!(await ask(p.confirm({ message: `${msg}\n  Go on anyway?`, initialValue: false }), "Cancelled. Nothing changed."))) fail("Nothing changed.");
  }

  const { code, extensions } = await chooseExtensions(args, template, interactive);
  if (interactive) {
    p.note(
      [
        "Adds        the Specpilot workflow (.claude/, AGENTS.md, CLAUDE.md, docs/)",
        template
          ? `Template    ${template.stack.label}: its rules and skills, never its starter app`
          : "Template    none: /adopt-project sets up rules and checks that fit your code",
        "Keeps       every file you already have; your code isn't touched",
        `Extensions  ${extensions.length ? `${extensions.length} in VS Code` : "none"}`,
        "Git         nothing is committed: you review the changes first",
      ].join("\n"),
      "Ready to add Specpilot",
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
    installed: [],
    warnings: [],
  };
  if (!interactive) p.log.info(`Adding Specpilot to the project in ${target}${template ? ` (${template.stack.label} template)` : ""}`);
  await runSteps(
    ctx,
    [
      workflowStep("existing"),
      ...(template ? [skillsStep()] : []),
      ...(extensions.length ? [extensionsStep(code!, extensions)] : []),
      manifestStep(VERSION),
    ],
    interactive,
  );
  for (const w of ctx.warnings) p.log.warn(w);

  const cd = shown === "." ? [] : [`cd ${shown.includes(" ") ? `"${shown}"` : shown}`];
  p.note(
    [
      ...cd,
      `git status               ${pc.dim("review what Specpilot added, then commit it")}`,
      `/adopt-project           ${pc.dim("in Claude Code: learns the project, writes PRD, Tech and DB as it is,")}`,
      `                         ${pc.dim("lists the gaps and lets you choose how far to align")}`,
      "",
      pc.dim("Then /plan-project <what you want to build next>. Guide: docs/agents/specpilot/README.md"),
    ].join("\n"),
    "Next steps",
  );

  const hasClaude = Boolean(which("claude"));
  const keepNote = "Specpilot is added. Run /adopt-project in Claude Code whenever you like.";
  const start: string =
    args.start ??
    (interactive
      ? await ask(
          p.select({
            message: "How do you want to start?",
            options: [
              {
                value: "claude",
                label: "Adopt the project in Claude Code",
                hint: hasClaude ? "opens Claude Code here and runs /adopt-project" : "Claude Code isn't installed: claude.com/claude-code",
                disabled: !hasClaude,
              },
              { value: "later", label: "I'll start later" },
            ],
            initialValue: hasClaude ? "claude" : "later",
          }),
          keepNote,
        )
      : "later");
  if (start === "claude") {
    if (!hasClaude) fail("Claude Code isn't installed. Get it at https://claude.com/claude-code, then run /adopt-project in your project.");
    p.outro(`Opening Claude Code in ${shown}…`);
    process.exit(await launchClaude(target, "/adopt-project"));
  }
  p.outro(`${pc.green("Done.")} Next: review the changes, then /adopt-project.`);
}

/** The folder is the top of a git repository. */
function isRepoRoot(dir: string): boolean {
  const top = tryRunSync("git", ["rev-parse", "--show-toplevel"], dir);
  return top !== null && resolve(top) === resolve(dir);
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

async function update(args: Args, dirArg: string | undefined, interactive: boolean): Promise<void> {
  const target = resolve(dirArg ?? ".");
  const shown = relative(process.cwd(), target) || ".";
  const manifest = readManifest(target);
  if (!manifest) {
    fail(`${shown} isn't a Specpilot project (no ${MANIFEST_PATH}). To add Specpilot to it, run: npx create-specpilot@latest ${shown}`);
  }
  const pack = manifest.type ? loadPack(manifest.type) : null;
  const packs = pack ? [loadPack("core"), pack] : [loadPack("core")];
  p.log.info(`${shown}: Specpilot ${manifest.specpilot} → ${VERSION} (${pack ? pack.label : "no template"})`);

  const plan = planUpdate(target, manifest, packs);
  const ctx: Ctx = {
    target,
    parent: dirname(target),
    name: basename(target),
    core: packs[0],
    pack,
    stackId: manifest.stack ?? null,
    installed: [],
    warnings: [],
  };
  const skills = manifest.stack ? stackModule(manifest.stack).outdatedVendorSkills(ctx) : [];

  if (!hasChanges(plan) && skills.length === 0) {
    if (manifest.specpilot !== VERSION && !args["dry-run"]) applyUpdate(target, manifest, packs, plan, VERSION);
    p.outro(`${pc.green("Already up to date.")} Nothing in your workflow files changes in ${VERSION}.`);
    return;
  }

  const files = (l: string[]) => `${l.length} file${l.length === 1 ? "" : "s"}`;
  const list = (paths: string[], max = 8) =>
    paths.slice(0, max).map((f) => `  ${f}`).join("\n") + (paths.length > max ? `\n  … and ${paths.length - max} more` : "");
  const lines = [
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

  applyUpdate(target, manifest, packs, plan, VERSION);
  p.log.success(`Workflow files updated to ${VERSION}`);
  if (skills.length) {
    checkTools(true);
    await runSteps(
      ctx,
      [{ title: "Reinstall agent skills", run: (c) => stackModule(manifest.stack!).installVendorSkills(c, skills) }],
      interactive,
    );
  }
  for (const w of ctx.warnings) p.log.warn(w);
  p.note(
    [
      "git diff                 review what changed",
      plan.merge.length ? `${INCOMING_DIR}/   merge each file into yours, then delete the folder` : "",
      `git commit -am "Update Specpilot to ${VERSION}"`,
    ]
      .filter(Boolean)
      .join("\n"),
    "Next steps",
  );
  p.outro(`${pc.green("Done.")} Your code, docs and settings weren't touched.`);
}

async function main(): Promise<void> {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        "no-template": { type: "boolean" },
        type: { type: "string" },
        stack: { type: "string" },
        extensions: { type: "string" },
        start: { type: "string" },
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
  p.intro(`${pc.bgCyan(pc.black(" Specpilot "))} ${pc.dim(`v${VERSION} · spec-driven, agentic development`)}`);

  if (positionals[0] === "update") return update(args, positionals[1], interactive);
  return create(args, positionals[0], interactive);
}

main().catch((e) => {
  const log = saveTranscript();
  p.cancel(`Something went wrong: ${e?.stack ?? e}\nFull log: ${log}`);
  process.exit(1);
});
