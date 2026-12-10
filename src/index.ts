#!/usr/bin/env node
import * as p from "@clack/prompts";
import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import pc from "picocolors";
import type { Ctx, Step } from "./context.js";
import { detectEditors, type Editor } from "./editors.js";
import { loadPack, loadProjectTypes, PACKAGE_ROOT, type Pack } from "./packs.js";
import { DEFAULT_DIR, defaultStack, questionsForAgents, stackOptions, typeOptions } from "./questions.js";
import { saveTranscript, tail, tryRunSync, which } from "./run.js";
import { checksStep, commitStep, extensionsStep, manifestStep, skillsStep, stackModule, workflowStep } from "./steps.js";

const VERSION: string = JSON.parse(readFileSync(join(PACKAGE_ROOT, "package.json"), "utf8")).version;

const HELP = `
${pc.bold("create-specpilot")} ${pc.dim(`v${VERSION}`)}: start a project set up for spec-driven, agentic development in Claude Code.

${pc.bold("Usage")}
  npx create-specpilot@latest                 asks you everything
  npx create-specpilot@latest <directory> [options]

${pc.bold("Options")}
  --type <id>            what you're building: web-app (mobile-app and website are coming soon)
  --stack <id>           nextjs-supabase (the recommended and only stack for web-app today)
  --extensions <list>    VS Code extensions to install: all | none | comma-separated ids
  --editor <id>          where to install them: code | cursor | windsurf (default: the first one found)
  --start <how>          after setup: claude (open Claude Code and run /plan-project) | later
  --idea <text>          a sentence about your app, passed to /plan-project with --start claude
  --no-git               don't create a git repository or the first commit
  -y, --yes              don't ask: use the flags and the defaults (for agents and scripts)
  --questions            print the questions as JSON, for an agent that asks them itself
  -v, --version          print the version
  -h, --help             print this help

${pc.bold("Example, without prompts")}
  npx create-specpilot@latest my-app --type web-app --stack nextjs-supabase --extensions all --yes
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
  const entries = readdirSync(target).filter((e) => !IGNORABLE.has(e));
  if (entries.length === 0) return newFolder(target);
  const pkgFile = join(target, "package.json");
  if (existsSync(pkgFile)) {
    const pkg = JSON.parse(readFileSync(pkgFile, "utf8"));
    if (pkg.dependencies?.next || pkg.devDependencies?.next) return { kind: "existing" };
    return { kind: "invalid", reason: "That folder has a project, but not a Next.js one. Pick a new folder name." };
  }
  return { kind: "invalid", reason: "That folder isn't empty. Pick a new folder name." };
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

function launchClaude(target: string, idea: string): Promise<number> {
  const prompt = idea ? `/plan-project ${idea}` : "/plan-project";
  return new Promise((done) => {
    const child = spawn("claude", [prompt], { cwd: target, stdio: "inherit", shell: process.platform === "win32" });
    child.on("close", (code) => done(code ?? 0));
    child.on("error", () => done(1));
  });
}

async function main(): Promise<void> {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        type: { type: "string" },
        stack: { type: "string" },
        extensions: { type: "string" },
        editor: { type: "string" },
        start: { type: "string" },
        idea: { type: "string" },
        "no-git": { type: "boolean" },
        yes: { type: "boolean", short: "y" },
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

  const types = loadProjectTypes();
  if (args.questions) return void console.log(JSON.stringify(questionsForAgents(types, VERSION), null, 2));

  const interactive = !args.yes && Boolean(process.stdin.isTTY && process.stdout.isTTY);
  p.intro(`${pc.bgCyan(pc.black(" Specpilot "))} ${pc.dim(`v${VERSION} · spec-driven, agentic development`)}`);

  // Tools the setup needs.
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 20 || (major === 20 && minor < 12)) fail(`Specpilot needs Node.js 20.12 or newer (you have ${process.versions.node}).`);
  if (!which("pnpm")) fail("Specpilot uses pnpm. Install it with `corepack enable pnpm` (or `npm install -g pnpm`), then run this again.");
  const hasGit = Boolean(which("git"));

  // 1. What are we building?
  const typeId: string =
    args.type ??
    (interactive
      ? await ask(p.select({ message: "What are we building today?", options: typeOptions(types) }))
      : types.find((t) => t.status === "available")!.id);
  const pack: Pack | undefined = types.find((t) => t.id === typeId);
  if (!pack) fail(`Unknown type "${typeId}". Available: ${types.filter((t) => t.status === "available").map((t) => t.id).join(", ")}.`);
  if (pack.status !== "available") fail(`${pack.label} is coming soon. Today Specpilot builds: ${types.filter((t) => t.status === "available").map((t) => t.label).join(", ")}.`);

  // 2. Which stack?
  const stackId: string =
    args.stack ??
    (interactive
      ? await ask(p.select({ message: "Which stack?", options: stackOptions(pack), initialValue: defaultStack(pack) }))
      : defaultStack(pack)!);
  const stack = pack.stacks?.find((s) => s.id === stackId);
  if (!stack || stack.status !== "available") fail(`Unknown stack "${stackId}" for ${pack.label}. Available: ${defaultStack(pack)}.`);

  // 3. Where?
  let dirInput = positionals[0];
  if (!dirInput) {
    if (!interactive) fail(`Give the project folder as the first argument, e.g. npx create-specpilot@latest ${DEFAULT_DIR} --yes`);
    dirInput = await ask(
      p.text({
        message: "What should the project folder be called?",
        placeholder: DEFAULT_DIR,
        defaultValue: DEFAULT_DIR,
        validate: (v) => {
          const state = inspectTarget(resolve(v || DEFAULT_DIR));
          return state.kind === "invalid" ? state.reason : undefined;
        },
      }),
    );
  }
  const target = resolve(dirInput || DEFAULT_DIR);
  const state = inspectTarget(target);
  if (state.kind === "invalid") fail(state.reason);
  const mode = state.kind;
  const shown = relative(process.cwd(), target) || ".";

  if (mode === "existing") {
    p.log.info(`${shown} is already a Next.js app: Specpilot will add its workflow and keep every file you have.`);
  }

  // Git: the project is its own repository, unless it sits inside another one.
  const repo = hasGit ? enclosingRepo(target) : null;
  let gitPlan: "init" | "commit" | "skip" = "init";
  if (args["no-git"] || !hasGit || mode === "existing") gitPlan = "skip";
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

  // 4. Editor extensions.
  const editors = detectEditors();
  let editor: Editor | undefined = args.editor ? editors.find((e) => e.id === args.editor) : editors[0];
  if (args.editor && !editor) p.log.warn(`The editor "${args.editor}" wasn't found; extensions won't be installed.`);
  const available = pack.editorExtensions ?? [];
  let extensions: string[] = [];
  if (args.extensions) {
    extensions =
      args.extensions === "all" ? available.map((e) => e.id) : args.extensions === "none" ? [] : args.extensions.split(",").map((s) => s.trim()).filter(Boolean);
  } else if (interactive && editor && available.length) {
    if (!args.editor && editors.length > 1) {
      const id = await ask(
        p.select({ message: "Which editor do you use?", options: editors.map((e) => ({ value: e.id, label: e.name })) }),
      );
      editor = editors.find((e) => e.id === id)!;
    }
    extensions = await ask(
      p.multiselect<string>({
        message: `Install our recommended ${editor.name} extensions? ${pc.dim("(space to toggle, enter to confirm, none is fine)")}`,
        options: available.map((e) => ({ value: e.id, label: e.label, hint: e.hint })),
        initialValues: available.map((e) => e.id),
        required: false,
      }),
    );
  }
  if (extensions.length && !editor) {
    p.log.warn("No VS Code, Cursor or Windsurf command was found, so extensions can't be installed now. Your editor will suggest them when you open the project (.vscode/extensions.json).");
  }

  // Summary and go.
  if (interactive) {
    p.note(
      [
        `${pc.dim("Building")}   ${pack.label} · ${stack.label}`,
        `${pc.dim("Folder")}     ${shown}${mode === "existing" ? " (existing app)" : ""}`,
        `${pc.dim("Extensions")} ${editor && extensions.length ? `${extensions.length} in ${editor.name}` : "none"}`,
        `${pc.dim("Git")}        ${gitPlan === "init" ? "new repository + first commit" : gitPlan === "commit" ? "first commit" : "no"}`,
      ].join("\n"),
      mode === "new" ? "Ready to create your starter project" : "Ready to add Specpilot",
    );
    const go = await ask(p.confirm({ message: mode === "new" ? "Create it?" : "Add it?" }));
    if (!go) fail("Nothing was created.");
  }

  const ctx: Ctx = {
    target,
    parent: dirname(target),
    name: basename(target),
    core: loadPack("core"),
    pack,
    stackId,
    installed: [],
    warnings: [],
  };
  const steps: Step[] = [
    ...(mode === "new" ? stackModule(stackId).scaffold : []),
    workflowStep(mode),
    skillsStep(),
    ...(editor && extensions.length ? [extensionsStep(editor, extensions)] : []),
    ...(mode === "new" ? [checksStep()] : []),
    manifestStep(VERSION, mode),
    ...(gitPlan !== "skip" ? [commitStep(gitPlan === "init")] : []),
  ];
  if (!interactive) {
    p.log.info(mode === "new" ? `Creating a ${pack.label} (${stack.label}) in ${target}` : `Adding Specpilot to the app in ${target}`);
  }
  await runSteps(ctx, steps, interactive);

  for (const w of ctx.warnings) p.log.warn(w);

  const cd = shown === "." ? [] : [`cd ${shown.includes(" ") ? `"${shown}"` : shown}`];
  p.note(
    [
      ...cd,
      `claude                   ${pc.dim("then /plan-project <describe your app>")}`,
      `pnpm dev                 ${pc.dim("http://localhost:3000")}`,
      "",
      pc.dim(mode === "existing" ? "Run /setup-project in Claude Code to add what the app is missing (Prettier, ESLint boundaries…)." : "How the workflow runs: docs/agents/specpilot/README.md"),
    ].join("\n"),
    "Next steps",
  );

  // 5. Start planning.
  const hasClaude = Boolean(which("claude"));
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
          "Your project is ready. Open it in Claude Code whenever you like.",
        )
      : "later");

  if (start === "claude") {
    if (!hasClaude) fail("Claude Code isn't installed. Get it at https://claude.com/claude-code, then run `claude` in your project.");
    const idea: string =
      args.idea ??
      (interactive
        ? await ask(
            p.text({
              message: "Describe your app in a sentence or two (or leave empty and tell Claude there)",
              placeholder: "A booking app for hair salons: clients book online, owners manage the calendar",
              defaultValue: "",
            }),
            "Your project is ready. Open it in Claude Code whenever you like.",
          )
        : "");
    p.outro(`Opening Claude Code in ${shown}…`);
    process.exit(await launchClaude(target, idea.trim()));
  }
  p.outro(`${pc.green("Done.")} Happy building.`);
}

main().catch((e) => {
  const log = saveTranscript();
  p.cancel(`Something went wrong: ${e?.stack ?? e}\nFull log: ${log}`);
  process.exit(1);
});
