import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Ctx, Step } from "../context.js";
import { composeAgentsMd, ensureGitignore, fillTemplate, frameworkBlocks, listTree, PACKS_DIR } from "../packs.js";
import { run } from "../run.js";

/** Config files the /setup-project skill also uses, so both stay in step. */
const refs = (ctx: Ctx) => join(PACKS_DIR, ctx.pack!.id, "files/.claude/skills/project-setup/references");
/** Starter code a new project gets once; it's the project's own code from then on. */
const scaffoldDir = (ctx: Ctx) => join(PACKS_DIR, ctx.pack!.id, "scaffold");

/** `name@version` with the version pinned in pack.json. */
function pinned(ctx: Ctx, name: string): string {
  const version = ctx.pack!.versions?.[name];
  if (!version) throw new Error(`No pinned version for ${name} in packs/${ctx.pack!.id}/pack.json.`);
  return `${name}@${version}`;
}

const pnpm = (ctx: Ctx, ...args: string[]) => run("pnpm", args, { cwd: ctx.target });

function readJson(file: string): any {
  return JSON.parse(readFileSync(file, "utf8"));
}

function editJson(file: string, edit: (json: any) => void): void {
  const json = readJson(file);
  edit(json);
  writeFileSync(file, JSON.stringify(json, null, 2) + "\n");
}

/** Files the workflow already put in the project, which the Next.js starter's own copies never replace. */
const KEEP_OURS = new Set(["CLAUDE.md", "README.md"]);

/**
 * Moves the generated app up into the project, which already holds the workflow: AGENTS.md keeps
 * ours with Next.js's blocks after it, .gitignore gets both sets of lines, and nothing of ours is replaced.
 */
function moveAppInto(from: string, ctx: Ctx): void {
  for (const entry of readdirSync(from)) {
    const src = join(from, entry);
    const to = join(ctx.target, entry);
    if (entry === "AGENTS.md") {
      const blocks = frameworkBlocks(readFileSync(src, "utf8"));
      ctx.frameworkAgentsMd = blocks;
      if (existsSync(to)) writeFileSync(to, composeAgentsMd(readFileSync(to, "utf8"), blocks));
      else renameSync(src, to);
    } else if (entry === ".gitignore" && existsSync(to)) {
      const ours = readFileSync(to, "utf8").split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
      writeFileSync(to, readFileSync(src, "utf8"));
      ensureGitignore(ctx.target, ours);
    } else if (!existsSync(to)) {
      renameSync(src, to);
    } else if (!KEEP_OURS.has(entry)) {
      ctx.warnings.push(`The Next.js starter's ${entry} wasn't added: the project already has one.`);
    }
  }
}

export const scaffold: Step[] = [
  {
    title: "Create the Next.js app",
    required: true,
    async run(ctx) {
      // The project folder already holds the workflow, and create-next-app wants an empty one: build the app
      // in a staging folder inside the project (same disk, and the folder name stays the package name), then move it up.
      const staging = join(ctx.target, ".specpilot", "setup");
      const app = join(staging, ctx.name);
      rmSync(staging, { recursive: true, force: true });
      mkdirSync(staging, { recursive: true });
      try {
        await run(
          "pnpm",
          [
            "dlx",
            pinned(ctx, "create-next-app"),
            app,
            "--typescript",
            "--tailwind",
            "--eslint",
            "--app",
            "--src-dir",
            "--import-alias",
            "@/*",
            "--use-pnpm",
            "--disable-git",
            "--no-agent-feedback",
            "--skip-install",
            "--yes",
          ],
          { cwd: staging, env: { CI: "1" } },
        );
        moveAppInto(app, ctx);
      } finally {
        rmSync(staging, { recursive: true, force: true });
      }
      await pnpm(ctx, "install");
      return `Next.js ${readJson(join(ctx.target, "package.json")).dependencies?.next ?? ""}`.trim();
    },
  },
  {
    title: "Add shadcn/ui",
    required: true,
    async run(ctx) {
      await run("pnpm", ["dlx", pinned(ctx, "shadcn"), "init", "--defaults", "--yes"], { cwd: ctx.target });
    },
  },
  {
    title: "Add Supabase",
    required: true,
    async run(ctx) {
      await pnpm(ctx, "add", "--save-exact", pinned(ctx, "@supabase/supabase-js"), pinned(ctx, "@supabase/ssr"));
      try {
        await run("pnpm", ["dlx", pinned(ctx, "supabase"), "init"], { cwd: ctx.target });
        return "client libraries + local supabase/ folder";
      } catch {
        ctx.warnings.push("Supabase local setup (supabase/ folder) was skipped: run `pnpm dlx supabase init` later.");
        return "client libraries";
      }
    },
  },
  {
    title: "Add Prettier, ESLint boundaries and Zod",
    required: true,
    async run(ctx) {
      await pnpm(ctx, "add", "--save-exact", pinned(ctx, "zod"), pinned(ctx, "server-only"));
      await pnpm(
        ctx,
        "add",
        "-D",
        "--save-exact",
        pinned(ctx, "prettier"),
        pinned(ctx, "prettier-plugin-tailwindcss"),
        pinned(ctx, "eslint-plugin-boundaries"),
      );
      copyFileSync(join(refs(ctx), "prettier.config.mjs"), join(ctx.target, "prettier.config.mjs"));
      copyFileSync(join(refs(ctx), "prettierignore"), join(ctx.target, ".prettierignore"));
      copyFileSync(join(refs(ctx), "eslint-boundaries.mjs"), join(ctx.target, "eslint.config.mjs"));
      copyFileSync(join(refs(ctx), "env.example"), join(ctx.target, ".env.example"));
      // The agents' task copies live in .claude/worktrees/: never part of this project's type check.
      const tsconfig = join(ctx.target, "tsconfig.json");
      if (existsSync(tsconfig)) editJson(tsconfig, (ts) => (ts.exclude = [...new Set([...(ts.exclude ?? []), ".claude/worktrees"])]));
      editJson(join(ctx.target, "package.json"), (pkg) => {
        pkg.scripts = {
          ...pkg.scripts,
          lint: "eslint",
          typecheck: "next typegen && tsc --noEmit",
          format: "prettier --write .",
          "format:check": "prettier --check .",
        };
      });
    },
  },
  {
    title: "Set up the app structure (Supabase clients, env, logger, styles)",
    required: true,
    async run(ctx) {
      // Starter code: Supabase clients and session proxy, Zod-checked env, the logger, the README.
      const root = scaffoldDir(ctx);
      for (const rel of listTree(root)) {
        const to = join(ctx.target, rel);
        mkdirSync(dirname(to), { recursive: true });
        copyFileSync(join(root, rel), to);
      }
      fillTemplate(join(ctx.target, "README.md"), { name: ctx.name });

      // Global styles live in src/styles/ (folder-structure rule), not in src/app/.
      const from = join(ctx.target, "src/app/globals.css");
      if (existsSync(from)) {
        mkdirSync(join(ctx.target, "src/styles"), { recursive: true });
        renameSync(from, join(ctx.target, "src/styles/globals.css"));
        const layout = join(ctx.target, "src/app/layout.tsx");
        writeFileSync(layout, readFileSync(layout, "utf8").replace(/["']\.\/globals\.css["']/, '"@/styles/globals.css"'));
        const components = join(ctx.target, "components.json");
        if (existsSync(components)) editJson(components, (c) => (c.tailwind = { ...c.tailwind, css: "src/styles/globals.css" }));
      }
      return "src/lib, src/proxy.ts, src/styles";
    },
  },
];

/** Fills docs/constitution/Tech.md with the versions this project actually has. */
export const decideStack: Step = {
  title: "Record the stack in Tech.md",
  async run(ctx) {
    const versionOf = (pkg: string): string | undefined => {
      const file = join(ctx.target, "node_modules", pkg, "package.json");
      return existsSync(file) ? readJson(file).version : undefined;
    };
    const pm = existsSync(join(ctx.target, "package.json"))
      ? String(readJson(join(ctx.target, "package.json")).packageManager ?? "").replace(/^pnpm@/, "").split("+")[0]
      : "";
    const values: Record<string, string> = { date: new Date().toISOString().slice(0, 10), pnpm: pm || "—" };
    for (const pkg of [
      "next",
      "react",
      "typescript",
      "tailwindcss",
      "@supabase/supabase-js",
      "@supabase/ssr",
      "zod",
      "eslint",
      "eslint-plugin-boundaries",
      "prettier",
    ]) {
      values[pkg] = versionOf(pkg) ?? "—";
    }
    values.shadcn = ctx.pack!.versions?.shadcn ?? "—";
    values.supabase = ctx.pack!.versions?.supabase ?? "—";
    fillTemplate(join(ctx.target, "docs/constitution/Tech.md"), values);
    return `Next.js ${values.next} · Supabase · shadcn/ui`;
  },
};

/** Installs the vendor skills at the commits pinned in pack.json. `only` limits it to some skills. */
export async function installVendorSkills(ctx: Ctx, only?: string[]): Promise<string> {
  const failed: string[] = [];
  let count = 0;
  for (const g of ctx.pack!.vendorSkills ?? []) {
    const skills = only ? g.skills.filter((s) => only.includes(s)) : g.skills;
    if (skills.length === 0) continue;
    const source = g.ref ? `${g.source}#${g.ref}` : g.source;
    try {
      await run(
        "pnpm",
        ["dlx", pinned(ctx, "skills"), "add", source, ...skills.flatMap((s) => ["--skill", s]), "--agent", "claude-code", "--yes"],
        { cwd: ctx.target },
      );
      count += skills.length;
    } catch {
      failed.push(...skills);
    }
  }
  // Some versions of the skills CLI stage files in .agents/ before copying them into .claude/.
  rmSync(join(ctx.target, ".agents"), { recursive: true, force: true });
  if (failed.length) {
    ctx.warnings.push(`Agent skills not installed: ${failed.join(", ")}. Run /setup-project skills in Claude Code later.`);
  }
  return `${count} skills`;
}

/**
 * The Next.js MCP in `.mcp.json`: version-matched docs during planning, and the running app's errors and
 * routes once it exists. The Supabase MCP needs the project's own Supabase project, so the planner adds it
 * when the owner provides one (prerequisites). Kept when the file already has a `next-devtools` server.
 */
export const mcpServers: Step = {
  title: "Connect the Next.js MCP",
  async run(ctx) {
    const file = join(ctx.target, ".mcp.json");
    const json = existsSync(file) ? readJson(file) : {};
    json.mcpServers ??= {};
    if (json.mcpServers["next-devtools"]) return "already in .mcp.json";
    const args = ["dlx", pinned(ctx, "next-devtools-mcp")];
    // On Windows a .cmd shim like pnpm only starts through cmd.
    json.mcpServers["next-devtools"] = process.platform === "win32" ? { command: "cmd", args: ["/c", "pnpm", ...args] } : { command: "pnpm", args };
    writeFileSync(file, JSON.stringify(json, null, 2) + "\n");
    return ".mcp.json";
  },
};

/** Vendor skills whose pinned commit differs from the one in the project's skills-lock.json. */
export function outdatedVendorSkills(ctx: Ctx): string[] {
  const lockFile = join(ctx.target, "skills-lock.json");
  const lock = existsSync(lockFile) ? readJson(lockFile).skills ?? {} : {};
  const outdated: string[] = [];
  for (const g of ctx.pack!.vendorSkills ?? []) {
    for (const s of g.skills) {
      const entry = lock[s];
      if (!entry || (g.ref && entry.ref !== g.ref && entry.commit !== g.ref)) outdated.push(s);
    }
  }
  return outdated;
}

/** The package scripts run as the project's checks once it is set up (Tech.md § Checks lists the same). */
export const checks: { name: string; args: string[] }[] = [
  { name: "lint", args: ["lint"] },
  { name: "typecheck", args: ["typecheck"] },
  { name: "format", args: ["format:check"] },
  { name: "build", args: ["build"] },
];

export async function formatProject(ctx: Ctx): Promise<void> {
  await pnpm(ctx, "format");
}
