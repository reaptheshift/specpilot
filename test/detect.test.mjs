import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { adoptedTechMd, assessFit, detectProject } from "../dist/detect.js";

const CORE_TECH = fileURLToPath(new URL("../packs/core/files/docs/constitution/Tech.md", import.meta.url));

/** A fake project: package.json plus empty marker files. */
function fake(pkg, files = []) {
  const dir = mkdtempSync(join(tmpdir(), "specpilot-detect-"));
  writeFileSync(join(dir, "package.json"), JSON.stringify(pkg));
  for (const f of files) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    if (f.endsWith("/")) mkdirSync(join(dir, f), { recursive: true });
    else writeFileSync(join(dir, f), f === ".env.example" ? "NEXT_PUBLIC_SUPABASE_URL=\nSTRIPE_SECRET_KEY=sk_\n" : "");
  }
  return dir;
}

test("Next.js + Supabase app: full fit, with what it uses", () => {
  const dir = fake(
    {
      dependencies: { next: "^16.1.0", react: "19.2.0", "@supabase/supabase-js": "^2.100.0", "@supabase/ssr": "0.10.0", zod: "^4.0.0" },
      devDependencies: { typescript: "^5.9.0", tailwindcss: "^4.1.0", eslint: "^9.0.0" },
      scripts: { build: "next build", lint: "eslint", typecheck: "tsc --noEmit" },
    },
    ["pnpm-lock.yaml", "components.json", "src/app/page.tsx", "supabase/config.toml", "vercel.json", ".env.example"],
  );
  const p = detectProject(dir);
  assert.equal(p.framework.label, "Next.js");
  assert.equal(p.framework.version, "16.1.0");
  assert.deepEqual(p.next, { router: "app", srcDir: true });
  assert.equal(p.packageManager.name, "pnpm");
  assert.deepEqual(p.ui, ["shadcn/ui"]);
  assert.equal(p.database[0].label, "Supabase");
  assert.match(p.database[0].evidence, /supabase\/ folder/);
  assert.deepEqual(p.auth, ["Supabase Auth"]);
  assert.deepEqual(p.hosting, ["Vercel"]);
  assert.deepEqual(p.envNames, ["NEXT_PUBLIC_SUPABASE_URL", "STRIPE_SECRET_KEY"]);
  assert.equal(p.checks.typecheck, "typecheck");
  assert.equal(p.checks.format, undefined);
  const fit = assessFit(p);
  assert.equal(fit.level, "full");
  assert.ok(fit.notes.some((n) => /format, test/.test(n)));
  rmSync(dir, { recursive: true });
});

test("Next.js + Prisma on npm: partial fit, and Tech.md doesn't claim Supabase", () => {
  const dir = fake(
    { dependencies: { next: "15.3.0", react: "19.1.0", "@prisma/client": "6.0.0", "next-auth": "5.0.0" }, scripts: { build: "next build" } },
    ["package-lock.json", "app/page.tsx", "prisma/schema.prisma"],
  );
  const p = detectProject(dir);
  const fit = assessFit(p);
  assert.equal(fit.level, "partial");
  assert.ok(fit.notes.some((n) => /Prisma, not Supabase/.test(n)));
  assert.ok(fit.notes.some((n) => /Package manager: npm/.test(n)));
  const tech = adoptedTechMd(readFileSync(CORE_TECH, "utf8"), p, "2026-12-10");
  assert.match(tech, /\| Database \/ backend \| Prisma \| 6\.0\.0 \| Found in code \|/);
  assert.doesNotMatch(tech, /Supabase/);
  assert.match(tech, /\| Language \| JavaScript \|/);
  assert.match(tech, /\| Production build \| `npm run build` \| available/);
  assert.match(tech, /\| Type check \| TBD \| missing/);
  assert.doesNotMatch(tech, /\| Decided \|/);
  rmSync(dir, { recursive: true });
});

test("not Next.js, a monorepo root, or already Specpilot: unsupported, with the reason", () => {
  const astro = fake({ dependencies: { astro: "5.0.0" } });
  assert.match(assessFit(detectProject(astro)).summary, /Next\.js apps today; this project uses Astro 5\.0\.0/);
  const mono = fake({ workspaces: ["apps/*"] }, ["turbo.json"]);
  assert.match(assessFit(detectProject(mono)).summary, /monorepo root/);
  const done = fake({ dependencies: { next: "16.0.0" } }, [".specpilot/manifest.json"]);
  writeFileSync(join(done, ".specpilot/manifest.json"), JSON.stringify({ specpilot: "0.2.0" }));
  assert.match(assessFit(detectProject(done)).summary, /already set up/);
  for (const d of [astro, mono, done]) rmSync(d, { recursive: true });
});

test("a folder without package.json isn't a project", () => {
  const dir = mkdtempSync(join(tmpdir(), "specpilot-detect-"));
  assert.equal(detectProject(dir), null);
  rmSync(dir, { recursive: true });
});
