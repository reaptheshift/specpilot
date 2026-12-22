import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Ctx, Step } from "./context.js";
import { installExtensions } from "./editors.js";
import {
  composeAgentsMd,
  copyFiles,
  ensureGitignore,
  MANIFEST_PATH,
  PACKS_DIR,
  projectPacks,
  recommendedExtensions,
  SIDECAR_SUFFIX,
  withoutFrameworkBlocks,
  workflowFiles,
  writeManifest,
} from "./packs.js";
import { run, tail } from "./run.js";
import { DEFAULT_AGENTS } from "./agents.js";
import * as nextjsSupabase from "./stacks/nextjs-supabase.js";
import { installVendorSkills } from "./vendor-skills.js";

const ROOT_DOCS = ["AGENTS.md", "CLAUDE.md"];

const TECH_MD = "docs/constitution/Tech.md";

/** The installer of a template's starter app. A template without one (`hasStarter`) has no module here. */
export function stackModule(stackId: string | null) {
  if (stackId === "nextjs-supabase") return nextjsSupabase;
  throw new Error(`No installer for the stack "${stackId}".`);
}

/** Copies the core workflow, and the template's files when there is one, into the project. */
export function workflowStep(mode: "new" | "existing"): Step {
  return {
    title: "Add the Loxper workflow",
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

      const files = workflowFiles(projectPacks(ctx.pack?.id ?? null, ctx.language).map((p) => p.id));
      // An existing project's Tech.md starts blank: /adopt-project fills it from the code. A template's
      // Tech.md describes the template's starter app, which an existing project doesn't have.
      if (mode === "existing") files.set(TECH_MD, join(PACKS_DIR, "core/files", TECH_MD));
      const result = copyFiles(files, ctx.target, {
        overwrite,
        sidecar: overwrite ? undefined : ROOT_DOCS,
      });
      ctx.installed.push(...result.written);

      // Next.js writes its own AGENTS.md block, and `next dev` adds it back when it's missing: keep it, after ours.
      if (ctx.frameworkAgentsMd && result.written.includes("AGENTS.md")) {
        writeFileSync(agentsFile, composeAgentsMd(readFileSync(agentsFile, "utf8"), ctx.frameworkAgentsMd));
      }

      const recs = join(ctx.target, ".vscode/extensions.json");
      const ids = recommendedExtensions(ctx.core, ctx.pack).map((e) => e.id);
      if (ids.length && !existsSync(recs)) {
        mkdirSync(join(ctx.target, ".vscode"), { recursive: true });
        writeFileSync(recs, JSON.stringify({ recommendations: ids }, null, 2) + "\n");
      }

      ensureGitignore(ctx.target, [...(ctx.core.gitignore ?? []), ...(ctx.pack ? ["!.env.example"] : [])]);

      const sidecars = result.written.filter((f) => f.endsWith(SIDECAR_SUFFIX));
      if (sidecars.length) {
        ctx.warnings.push(
          `You already had ${sidecars.map((f) => f.replace(SIDECAR_SUFFIX, ".md")).join(" and ")}: ` +
            `Loxper's version is in ${sidecars.join(" and ")}. Merge it into yours, then delete it.`,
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

export function skillsStep(): Step {
  return {
    title: "Install the template's agent skills",
    run: (ctx) => installVendorSkills(ctx),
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
    title: "Record what Loxper installed",
    async run(ctx) {
      writeManifest(
        ctx.target,
        {
          loxper: version,
          type: ctx.pack?.id ?? null,
          stack: ctx.stackId,
          language: ctx.language,
          agents: ctx.agents ?? DEFAULT_AGENTS,
          createdAt: new Date().toISOString(),
          projectOwned: [...(ctx.core.projectOwned ?? []), ...(ctx.pack?.projectOwned ?? [])],
        },
        // Only Loxper's own workflow files, never sidecars or the user's files.
        ctx.installed.filter((f) => !f.endsWith(SIDECAR_SUFFIX)),
      );
      return MANIFEST_PATH;
    },
  };
}

export function mcpStep(): Step {
  return {
    title: "Connect the Next.js MCP",
    run: (ctx) => stackModule(ctx.stackId!).mcpServers.run(ctx),
  };
}

export const FIRST_COMMIT = "Initial commit from Loxper";

export function commitStep(init: boolean, message = FIRST_COMMIT): Step {
  return {
    title: init ? "Create the git repository and first commit" : message === FIRST_COMMIT ? "Create the first commit" : `Commit: ${message}`,
    async run(ctx) {
      const git = (...args: string[]) => run("git", args, { cwd: ctx.target });
      if (init) await git("init", "-b", "main");
      await git("add", "-A");
      try {
        await git("commit", "-m", message);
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
