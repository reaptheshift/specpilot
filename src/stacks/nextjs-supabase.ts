import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Ctx, Step } from "../context.js";
import { packFilesDir } from "../packs.js";
import { run } from "../run.js";

/** Config files the /setup-project skill also uses, so both stay in step. */
const refs = (ctx: Ctx) => join(packFilesDir(ctx.pack.id), ".claude/skills/project-setup/references");

const pnpm = (ctx: Ctx, ...args: string[]) => run("pnpm", args, { cwd: ctx.target });

function editPackageJson(ctx: Ctx, edit: (pkg: Record<string, any>) => void): void {
  const file = join(ctx.target, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  edit(pkg);
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
}

export const scaffold: Step[] = [
  {
    title: "Create the Next.js app",
    required: true,
    async run(ctx) {
      await run(
        "pnpm",
        [
          "create",
          "next-app@latest",
          ctx.target,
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
          "--yes",
        ],
        { cwd: ctx.parent, env: { CI: "1" } },
      );
      const agents = join(ctx.target, "AGENTS.md");
      if (existsSync(agents)) ctx.frameworkAgentsMd = readFileSync(agents, "utf8");
      const pkg = JSON.parse(readFileSync(join(ctx.target, "package.json"), "utf8"));
      return `Next.js ${pkg.dependencies?.next ?? ""}`.trim();
    },
  },
  {
    title: "Add shadcn/ui",
    async run(ctx) {
      await run("pnpm", ["dlx", "shadcn@latest", "init", "--defaults", "--yes"], { cwd: ctx.target });
    },
  },
  {
    title: "Add Supabase",
    required: true,
    async run(ctx) {
      await pnpm(ctx, "add", "@supabase/supabase-js", "@supabase/ssr");
      try {
        await run("pnpm", ["dlx", "supabase", "init"], { cwd: ctx.target });
        return "client libraries + local supabase/ folder";
      } catch {
        ctx.warnings.push("Supabase local setup (supabase/ folder) was skipped: run `pnpm dlx supabase init` later.");
        return "client libraries";
      }
    },
  },
  {
    title: "Add Prettier and ESLint boundaries",
    required: true,
    async run(ctx) {
      await pnpm(ctx, "add", "-D", "prettier", "prettier-plugin-tailwindcss", "eslint-plugin-boundaries");
      copyFileSync(join(refs(ctx), "prettier.config.mjs"), join(ctx.target, "prettier.config.mjs"));
      copyFileSync(join(refs(ctx), "prettierignore"), join(ctx.target, ".prettierignore"));
      copyFileSync(join(refs(ctx), "eslint-boundaries.mjs"), join(ctx.target, "eslint.config.mjs"));
      copyFileSync(join(refs(ctx), "env.example"), join(ctx.target, ".env.example"));
      editPackageJson(ctx, (pkg) => {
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
];

export async function installVendorSkills(ctx: Ctx): Promise<string> {
  const groups = ctx.pack.vendorSkills ?? [];
  const failed: string[] = [];
  let count = 0;
  for (const g of groups) {
    const skillArgs = g.skills.flatMap((s) => ["--skill", s]);
    try {
      await run("pnpm", ["dlx", "skills", "add", g.source, ...skillArgs, "--agent", "claude-code", "--yes"], {
        cwd: ctx.target,
      });
      count += g.skills.length;
    } catch {
      failed.push(...g.skills);
    }
  }
  // Some versions of the skills CLI stage files in .agents/ before copying them into .claude/.
  rmSync(join(ctx.target, ".agents"), { recursive: true, force: true });
  if (failed.length) {
    ctx.warnings.push(`Agent skills not installed: ${failed.join(", ")}. Run /setup-project skills in Claude Code later.`);
  }
  return `${count} skills`;
}

/** The package scripts run as the project's checks once it is set up (Tech.md § Checks lists the same). */
export const checks: { name: string; args: string[] }[] = [
  { name: "lint", args: ["lint"] },
  { name: "typecheck", args: ["typecheck"] },
  { name: "format", args: ["format:check"] },
];

export async function formatProject(ctx: Ctx): Promise<void> {
  await pnpm(ctx, "format");
}
