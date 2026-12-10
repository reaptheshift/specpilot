import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Ctx, Step } from "./context.js";
import { installExtensions, type Editor } from "./editors.js";
import { copyPack, ensureGitignore, writeManifest } from "./packs.js";
import { run, tail } from "./run.js";
import * as nextjsSupabase from "./stacks/nextjs-supabase.js";

const ROOT_DOCS = ["AGENTS.md", "CLAUDE.md"];

/** True when a file holds only blocks Next.js generates (<!-- BEGIN:nextjs-… --> … <!-- END:nextjs-… -->). */
function onlyFrameworkBlocks(text: string): boolean {
  return text.replace(/<!-- BEGIN:nextjs-[\w-]+ -->[\s\S]*?<!-- END:nextjs-[\w-]+ -->/g, "").trim() === "";
}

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
      const sidecar = overwrite ? undefined : ROOT_DOCS;
      // An existing app's AGENTS.md that Next.js wrote by itself is merged like a new one's, not set aside.
      const agentsFile = join(ctx.target, "AGENTS.md");
      if (mode === "existing" && existsSync(agentsFile) && onlyFrameworkBlocks(readFileSync(agentsFile, "utf8"))) {
        ctx.frameworkAgentsMd = readFileSync(agentsFile, "utf8");
        rmSync(agentsFile);
      }
      const results = [ctx.core.id, ctx.pack.id].map((id) => copyPack(id, ctx.target, { overwrite, sidecar }));
      for (const r of results) ctx.installed.push(...r.written);

      // Next.js writes its own AGENTS.md block, and `next dev` adds it back when it's missing: keep it, after ours.
      if (ctx.frameworkAgentsMd) {
        writeFileSync(agentsFile, readFileSync(agentsFile, "utf8").trimEnd() + "\n\n" + ctx.frameworkAgentsMd.trim() + "\n");
      }

      const recs = join(ctx.target, ".vscode/extensions.json");
      const ids = (ctx.pack.editorExtensions ?? []).map((e) => e.id);
      if (ids.length && !existsSync(recs)) {
        mkdirSync(join(ctx.target, ".vscode"), { recursive: true });
        writeFileSync(recs, JSON.stringify({ recommendations: ids }, null, 2) + "\n");
        ctx.installed.push(".vscode/extensions.json");
      }

      ensureGitignore(ctx.target, [...(ctx.core.gitignore ?? []), "!.env.example"]);

      const sidecars = results.flatMap((r) => r.written).filter((f) => f.endsWith(".specpilot.md"));
      if (sidecars.length) {
        ctx.warnings.push(
          `You already had ${sidecars.map((f) => f.replace(".specpilot.md", ".md")).join(" and ")}: ` +
            `Specpilot's version is in ${sidecars.join(" and ")}. Merge it into yours, then delete it.`,
        );
      }
      const kept = results.flatMap((r) => r.kept);
      const count = results.reduce((n, r) => n + r.written.length, 0);
      return kept.length ? `${count} files, ${kept.length} of yours kept` : `${count} files`;
    },
  };
}

export function skillsStep(): Step {
  return {
    title: "Install agent skills (shadcn, Supabase, React, design)",
    run: (ctx) => stackModule(ctx.stackId).installVendorSkills(ctx),
  };
}

export function extensionsStep(editor: Editor, ids: string[]): Step {
  return {
    title: `Install ${ids.length} ${editor.name} extension${ids.length === 1 ? "" : "s"}`,
    async run(ctx) {
      const failed = await installExtensions(editor, ids, ctx.target);
      if (failed.length) ctx.warnings.push(`${editor.name} extensions not installed: ${failed.join(", ")}.`);
      return failed.length ? `${ids.length - failed.length} of ${ids.length}` : undefined;
    },
  };
}

/** Formats the code, runs the stack's checks and records what was installed. */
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

export function manifestStep(version: string, mode: "new" | "existing"): Step {
  return {
    title: "Record what Specpilot installed",
    async run(ctx) {
      const owned = [...(ctx.core.projectOwned ?? []), ...(ctx.pack.projectOwned ?? [])];
      writeManifest(
        ctx.target,
        {
          specpilot: version,
          type: ctx.pack.id,
          stack: ctx.stackId,
          createdAt: new Date().toISOString(),
          projectOwned: owned,
        },
        // In an existing project only Specpilot's own files are recorded, not the user's.
        mode === "new" ? ctx.installed : ctx.installed.filter((f) => !f.endsWith(".specpilot.md")),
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
