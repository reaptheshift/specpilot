import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Ctx } from "./context.js";
import { noun, t } from "./i18n.js";
import { pinned } from "./packs.js";
import { run } from "./run.js";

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
        ["dlx", pinned(ctx.pack!, "skills"), "add", source, ...skills.flatMap((s) => ["--skill", s]), "--agent", "claude-code", "--yes"],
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
    ctx.warnings.push(
      t(
        `Agent skills not installed: ${failed.join(", ")}. Ask Claude Code to install them later: the project-setup skill says how.`,
        `Skill-ovi koji nisu instalirani: ${failed.join(", ")}. Kasnije reci Claude Code-u da ih instalira: skill project-setup kaže kako.`,
      ),
    );
  }
  return t(`${count} skills`, `${count} ${noun(count, "skill", "skill-a", "skill-ova")}`);
}

/** Vendor skills whose pinned commit differs from the one in the project's skills-lock.json. */
export function outdatedVendorSkills(ctx: Ctx): string[] {
  const lockFile = join(ctx.target, "skills-lock.json");
  const lock = existsSync(lockFile) ? JSON.parse(readFileSync(lockFile, "utf8")).skills ?? {} : {};
  const outdated: string[] = [];
  for (const g of ctx.pack!.vendorSkills ?? []) {
    for (const s of g.skills) {
      const entry = lock[s];
      if (!entry || (g.ref && entry.ref !== g.ref && entry.commit !== g.ref)) outdated.push(s);
    }
  }
  return outdated;
}
