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
import { files as countFiles, noun, t } from "./i18n.js";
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
    title: t("Add the Loxper workflow", "Dodavanje Loxper workflow-a"),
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
          t(
            `You already had ${sidecars.map((f) => f.replace(SIDECAR_SUFFIX, ".md")).join(" and ")}: ` +
              `Loxper's version is in ${sidecars.join(" and ")}. Merge it into yours, then delete it.`,
            `Već imaš ${sidecars.map((f) => f.replace(SIDECAR_SUFFIX, ".md")).join(" i ")}: ` +
              `Loxperova verzija je u ${sidecars.join(" i ")}. Spoji je sa svojom, pa je obriši.`,
          ),
        );
      }
      const count = countFiles(result.written.length);
      const kept = result.kept.length;
      return kept ? t(`${count}, ${kept} of yours kept`, `${count}, zadržano tvojih: ${kept}`) : count;
    },
  };
}

export function stackDocsStep(stackId: string): Step {
  return stackModule(stackId).decideStack;
}

export function skillsStep(): Step {
  return {
    title: t("Install the template's agent skills", "Instaliranje skill-ova iz šablona"),
    run: (ctx) => installVendorSkills(ctx),
  };
}

export function extensionsStep(code: string, ids: string[]): Step {
  return {
    title: t(`Install ${ids.length} VS Code extension${ids.length === 1 ? "" : "s"}`, `Instaliranje ${ids.length} VS Code ${noun(ids.length, "ekstenzije", "ekstenzije", "ekstenzija")}`),
    async run(ctx) {
      const failed = await installExtensions(code, ids, ctx.target);
      if (failed.length) {
        ctx.warnings.push(
          t(
            `VS Code didn't install: ${failed.join(", ")}. Open the project in VS Code and it offers them again, or search for each name in its Extensions view.`,
            `VS Code nije instalirao: ${failed.join(", ")}. Kad otvoriš projekat, VS Code ih ponovo nudi, a možeš i da ih potražiš po imenu u delu Extensions.`,
          ),
        );
      }
      return failed.length ? t(`${ids.length - failed.length} of ${ids.length}`, `${ids.length - failed.length} od ${ids.length}`) : undefined;
    },
  };
}

/** Formats the code and runs the stack's checks. */
export function checksStep(): Step {
  return {
    title: t("Format and run the checks", "Formatiranje koda i pokretanje provera"),
    async run(ctx) {
      const stack = stackModule(ctx.stackId);
      try {
        await stack.formatProject(ctx);
      } catch (e: any) {
        ctx.warnings.push(`${t("Formatting failed:", "Formatiranje nije uspelo:")}\n${tail(e.output ?? String(e))}`);
      }
      const results: string[] = [];
      for (const check of stack.checks) {
        try {
          await run("pnpm", check.args, { cwd: ctx.target });
          results.push(`${check.name} ✓`);
        } catch (e: any) {
          results.push(`${check.name} ✗`);
          ctx.warnings.push(`${t(`The ${check.name} check failed:`, `Provera ${check.name} nije prošla:`)}\n${tail(e.output ?? String(e))}`);
        }
      }
      return results.join(" · ");
    },
  };
}

export function manifestStep(version: string): Step {
  return {
    title: t("Record what Loxper installed", "Beleženje šta je Loxper instalirao"),
    async run(ctx) {
      writeManifest(
        ctx.target,
        {
          loxper: version,
          type: ctx.pack?.id ?? null,
          stack: ctx.stackId,
          language: ctx.language,
          agents: ctx.agents ?? DEFAULT_AGENTS,
          extensions: ctx.extensions ?? false,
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
    title: t("Connect the Next.js MCP", "Povezivanje Next.js MCP-a"),
    run: (ctx) => stackModule(ctx.stackId!).mcpServers.run(ctx),
  };
}

export const FIRST_COMMIT = "Initial commit from Loxper";

export function commitStep(init: boolean, message = FIRST_COMMIT): Step {
  return {
    title: init
      ? t("Create the git repository and first commit", "Pravljenje git repozitorijuma i prvog commit-a")
      : message === FIRST_COMMIT
        ? t("Create the first commit", "Pravljenje prvog commit-a")
        : t(`Commit: ${message}`, `Pravljenje commit-a: ${message}`),
    async run(ctx) {
      const git = (...args: string[]) => run("git", args, { cwd: ctx.target });
      if (init) await git("init", "-b", "main");
      await git("add", "-A");
      try {
        await git("commit", "-m", message);
      } catch (e: any) {
        ctx.warnings.push(
          `${t(
            "The first commit failed (often because git's user.name / user.email aren't set). Your files are staged: run `git commit -m \"Initial commit\"` when ready.",
            "Prvi commit nije uspeo (najčešće zato što u git-u nisu podešeni user.name / user.email). Fajlovi su pripremljeni: kad to rešiš, pokreni `git commit -m \"Initial commit\"`.",
          )}\n${tail(e.output ?? "", 5)}`,
        );
        return t("files staged, not committed", "fajlovi su pripremljeni, bez commit-a");
      }
      return "branch main";
    },
  };
}
