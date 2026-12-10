import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Ctx, Step } from "./context.js";
import { adoptedTechMd } from "./detect.js";
import { installExtensions } from "./editors.js";
import {
  composeAgentsMd,
  copyFiles,
  ensureGitignore,
  PACKS_DIR,
  withoutFrameworkBlocks,
  workflowFiles,
  writeManifest,
} from "./packs.js";
import { run, tail } from "./run.js";
import * as nextjsSupabase from "./stacks/nextjs-supabase.js";

const ROOT_DOCS = ["AGENTS.md", "CLAUDE.md"];

export function stackModule(stackId: string) {
  if (stackId === "nextjs-supabase") return nextjsSupabase;
  throw new Error(`No installer for the stack "${stackId}".`);
}

/** Copies the core workflow and the chosen pack into the project. */
export function workflowStep(mode: "new" | "existing"): Step {
  return {
    title: "Add the Specpilot workflow",
    required: true,
    async run(ctx) {
      const overwrite = mode === "new";
      // An existing app's AGENTS.md that Next.js wrote by itself is merged like a new one's, not set aside.
      const agentsFile = join(ctx.target, "AGENTS.md");
      if (mode === "existing" && existsSync(agentsFile)) {
        const text = readFileSync(agentsFile, "utf8");
        if (withoutFrameworkBlocks(text) === "") {
          ctx.frameworkAgentsMd = text;
          rmSync(agentsFile);
        }
      }

      const result = copyFiles(workflowFiles([ctx.core.id, ctx.pack.id]), ctx.target, {
        overwrite,
        sidecar: overwrite ? undefined : ROOT_DOCS,
      });
      ctx.installed.push(...result.written);

      // Next.js writes its own AGENTS.md block, and `next dev` adds it back when it's missing: keep it, after ours.
      if (ctx.frameworkAgentsMd && result.written.includes("AGENTS.md")) {
        writeFileSync(agentsFile, composeAgentsMd(readFileSync(agentsFile, "utf8"), ctx.frameworkAgentsMd));
      }

      const recs = join(ctx.target, ".vscode/extensions.json");
      const ids = (ctx.pack.editorExtensions ?? []).map((e) => e.id);
      if (ids.length && !existsSync(recs)) {
        mkdirSync(join(ctx.target, ".vscode"), { recursive: true });
        writeFileSync(recs, JSON.stringify({ recommendations: ids }, null, 2) + "\n");
      }

      ensureGitignore(ctx.target, [...(ctx.core.gitignore ?? []), "!.env.example"]);

      const sidecars = result.written.filter((f) => f.endsWith(".specpilot.md"));
      if (sidecars.length) {
        ctx.warnings.push(
          `You already had ${sidecars.map((f) => f.replace(".specpilot.md", ".md")).join(" and ")}: ` +
            `Specpilot's version is in ${sidecars.join(" and ")}. Merge it into yours, then delete it.`,
        );
      }
      const count = result.written.length;
      return result.kept.length ? `${count} files, ${result.kept.length} of yours kept` : `${count} files`;
    },
  };
}

export function stackDocsStep(stackId: string): Step {
  return stackModule(stackId).decideStack;
}

/** In an existing app: Tech.md records what the project really has, for /adopt-project to confirm. */
export function adoptedTechStep(): Step {
  return {
    title: "Record what the project uses (Tech.md)",
    async run(ctx) {
      const rel = "docs/constitution/Tech.md";
      if (!ctx.profile || !ctx.installed.includes(rel)) return "kept your Tech.md";
      const template = readFileSync(join(PACKS_DIR, "core/files", rel), "utf8");
      writeFileSync(join(ctx.target, rel), adoptedTechMd(template, ctx.profile, new Date().toISOString().slice(0, 10)));
      return "found in code; /adopt-project confirms it";
    },
  };
}

export function skillsStep(): Step {
  return {
    title: "Install agent skills (shadcn, Supabase, React, design)",
    run: (ctx) => stackModule(ctx.stackId).installVendorSkills(ctx),
  };
}

export function extensionsStep(code: string, ids: string[]): Step {
  return {
    title: `Install ${ids.length} VS Code extension${ids.length === 1 ? "" : "s"}`,
    async run(ctx) {
      const failed = await installExtensions(code, ids, ctx.target);
      if (failed.length) ctx.warnings.push(`VS Code extensions not installed: ${failed.join(", ")}.`);
      return failed.length ? `${ids.length - failed.length} of ${ids.length}` : undefined;
    },
  };
}

/** Formats the code and runs the stack's checks. */
export function checksStep(): Step {
  return {
    title: "Format and run the checks",
    async run(ctx) {
      const stack = stackModule(ctx.stackId);
      try {
        await stack.formatProject(ctx);
      } catch (e: any) {
        ctx.warnings.push(`Formatting failed:\n${tail(e.output ?? String(e))}`);
      }
      const results: string[] = [];
      for (const check of stack.checks) {
        try {
          await run("pnpm", check.args, { cwd: ctx.target });
          results.push(`${check.name} ✓`);
        } catch (e: any) {
          results.push(`${check.name} ✗`);
          ctx.warnings.push(`The ${check.name} check failed:\n${tail(e.output ?? String(e))}`);
        }
      }
      return results.join(" · ");
    },
  };
}

export function manifestStep(version: string): Step {
  return {
    title: "Record what Specpilot installed",
    async run(ctx) {
      writeManifest(
        ctx.target,
        {
          specpilot: version,
          type: ctx.pack.id,
          stack: ctx.stackId,
          createdAt: new Date().toISOString(),
          projectOwned: [...(ctx.core.projectOwned ?? []), ...(ctx.pack.projectOwned ?? [])],
        },
        // Only Specpilot's own workflow files, never sidecars or the user's files.
        ctx.installed.filter((f) => !f.endsWith(".specpilot.md")),
      );
      return ".specpilot/manifest.json";
    },
  };
}

export function commitStep(init: boolean): Step {
  return {
    title: init ? "Create the git repository and first commit" : "Create the first commit",
    async run(ctx) {
      const git = (...args: string[]) => run("git", args, { cwd: ctx.target });
      if (init) await git("init", "-b", "main");
      await git("add", "-A");
      try {
        await git("commit", "-m", "Initial commit from Specpilot");
      } catch (e: any) {
        ctx.warnings.push(
          "The first commit failed (often because git's user.name / user.email aren't set). " +
            "Your files are staged: run `git commit -m \"Initial commit\"` when ready.\n" +
            tail(e.output ?? "", 5),
        );
        return "files staged, not committed";
      }
      return "branch main";
    },
  };
}
