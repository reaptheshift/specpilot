import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { MANIFEST_PATH } from "./packs.js";
import { tryRunSync } from "./run.js";

/** What an existing project is built with, read from its files. No guessing, no network, no changes. */
export interface Profile {
  dir: string;
  name?: string;
  packageManager: { name: "pnpm" | "npm" | "yarn" | "bun" | null; version?: string; lockfile?: string };
  /** The folder is a monorepo root (workspaces) rather than one app. */
  monorepoRoot: boolean;
  framework: { id: string; label: string; version?: string } | null;
  next?: { router: "app" | "pages" | "app + pages" | "none found"; srcDir: boolean };
  react?: string;
  typescript?: string;
  tailwind?: string;
  ui: string[];
  database: { label: string; version?: string; evidence: string }[];
  auth: string[];
  validation: string[];
  tooling: { eslint?: string; prettier?: string; boundaries?: string; others: string[]; tests: string[] };
  /** The project's checks, by kind, as package.json scripts. */
  checks: Record<CheckKind, string | undefined>;
  hosting: string[];
  envNames: string[];
  git: { repo: boolean; clean?: boolean; branch?: string };
  /** The Specpilot version that set the project up, if it already has one. */
  specpilot?: string;
}

export type CheckKind = "typecheck" | "lint" | "format" | "test" | "build";

export interface Fit {
  /** full: Specpilot's web app pack fits as is · partial: it fits, with differences to sort out · unsupported: not today. */
  level: "full" | "partial" | "unsupported";
  pack?: string;
  stack?: string;
  summary: string;
  notes: string[];
}

const FRAMEWORKS: [string, string][] = [
  ["next", "Next.js"],
  ["nuxt", "Nuxt"],
  ["@sveltejs/kit", "SvelteKit"],
  ["astro", "Astro"],
  ["@remix-run/react", "Remix"],
  ["@react-router/dev", "React Router (framework)"],
  ["gatsby", "Gatsby"],
  ["expo", "Expo (React Native)"],
  ["react-native", "React Native"],
  ["@angular/core", "Angular"],
  ["vue", "Vue"],
  ["vite", "Vite"],
  ["@nestjs/core", "NestJS"],
  ["express", "Express"],
];

const UI_LIBS: [string, string][] = [
  ["@mui/material", "MUI"],
  ["@chakra-ui/react", "Chakra UI"],
  ["@mantine/core", "Mantine"],
  ["antd", "Ant Design"],
  ["@headlessui/react", "Headless UI"],
  ["@heroui/react", "HeroUI"],
];

const DATABASES: [string, string][] = [
  ["@supabase/supabase-js", "Supabase"],
  ["@prisma/client", "Prisma"],
  ["drizzle-orm", "Drizzle"],
  ["firebase", "Firebase"],
  ["mongoose", "MongoDB (Mongoose)"],
  ["convex", "Convex"],
  ["@neondatabase/serverless", "Neon (Postgres)"],
  ["pg", "Postgres (pg)"],
];

const AUTH: [string, string][] = [
  ["next-auth", "Auth.js (NextAuth)"],
  ["@auth/core", "Auth.js"],
  ["@clerk/nextjs", "Clerk"],
  ["better-auth", "Better Auth"],
  ["lucia", "Lucia"],
  ["@kinde-oss/kinde-auth-nextjs", "Kinde"],
  ["@supabase/ssr", "Supabase Auth"],
];

const CHECK_SCRIPTS: Record<CheckKind, string[]> = {
  typecheck: ["typecheck", "type-check", "types", "tsc", "check-types"],
  lint: ["lint"],
  format: ["format:check", "format-check", "prettier:check", "fmt:check"],
  test: ["test", "test:unit", "vitest"],
  build: ["build"],
};

function readJson(file: string): any {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return undefined;
  }
}

/** Folders from dir up to the git root (or 6 levels), for lockfiles of a monorepo app. */
function upwards(dir: string, stopAt: string | null): string[] {
  const out: string[] = [];
  let current = dir;
  for (let i = 0; i < 6; i++) {
    out.push(current);
    if (stopAt && current === stopAt) break;
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return out;
}

export function detectProject(dir: string): Profile | null {
  const pkg = readJson(join(dir, "package.json"));
  if (!pkg) return null;
  const deps: Record<string, string> = { ...pkg.peerDependencies, ...pkg.devDependencies, ...pkg.dependencies };
  const has = (name: string) => name in deps;
  /** The installed version when node_modules has it, otherwise the version from package.json. */
  const version = (name: string): string | undefined => {
    if (!has(name)) return undefined;
    const installed = readJson(join(dir, "node_modules", name, "package.json"))?.version;
    return installed ?? deps[name].replace(/^[\^~>=<\s]+/, "");
  };
  const exists = (rel: string) => existsSync(join(dir, rel));

  const gitRoot = tryRunSync("git", ["rev-parse", "--show-toplevel"], dir);
  const status = gitRoot !== null ? tryRunSync("git", ["status", "--porcelain"], dir) : null;

  // Package manager: the packageManager field, else the nearest lockfile (a monorepo app has it at the root).
  const pm: Profile["packageManager"] = { name: null };
  const declared = String(pkg.packageManager ?? "").match(/^(pnpm|npm|yarn|bun)@([^+]+)/);
  const lockfiles: [string, Profile["packageManager"]["name"]][] = [
    ["pnpm-lock.yaml", "pnpm"],
    ["bun.lock", "bun"],
    ["bun.lockb", "bun"],
    ["yarn.lock", "yarn"],
    ["package-lock.json", "npm"],
  ];
  search: for (const folder of upwards(dir, gitRoot)) {
    for (const [file, name] of lockfiles) {
      if (existsSync(join(folder, file))) {
        pm.name = name;
        pm.lockfile = relative(dir, join(folder, file)) || file;
        break search;
      }
    }
  }
  if (declared) {
    pm.name = declared[1] as Profile["packageManager"]["name"];
    pm.version = declared[2];
  }

  const framework = FRAMEWORKS.find(([id]) => has(id));
  const profile: Profile = {
    dir,
    name: pkg.name,
    packageManager: pm,
    monorepoRoot: Boolean(pkg.workspaces) || exists("pnpm-workspace.yaml") || exists("turbo.json") || exists("nx.json"),
    framework: framework ? { id: framework[0], label: framework[1], version: version(framework[0]) } : null,
    react: version("react"),
    typescript: version("typescript"),
    tailwind: version("tailwindcss"),
    ui: [],
    database: [],
    auth: AUTH.filter(([id]) => has(id)).map(([, label]) => label),
    validation: ["zod", "yup", "valibot"].filter(has),
    tooling: {
      eslint: version("eslint"),
      prettier: version("prettier"),
      boundaries: version("eslint-plugin-boundaries"),
      others: [
        ["@biomejs/biome", "Biome"],
        ["oxlint", "oxlint"],
      ]
        .filter(([id]) => has(id))
        .map(([, label]) => label),
      tests: [
        ["vitest", "Vitest"],
        ["jest", "Jest"],
        ["@playwright/test", "Playwright"],
        ["cypress", "Cypress"],
      ]
        .filter(([id]) => has(id))
        .map(([, label]) => label),
    },
    checks: { typecheck: undefined, lint: undefined, format: undefined, test: undefined, build: undefined },
    hosting: [],
    envNames: [],
    git: { repo: gitRoot !== null, clean: status === null ? undefined : status === "", branch: tryRunSync("git", ["branch", "--show-current"], dir) ?? undefined },
    specpilot: readJson(join(dir, MANIFEST_PATH))?.specpilot,
  };

  if (profile.framework?.id === "next") {
    const app = exists("app") || exists("src/app");
    const pages = exists("pages") || exists("src/pages");
    profile.next = {
      router: app && pages ? "app + pages" : app ? "app" : pages ? "pages" : "none found",
      srcDir: exists("src/app") || exists("src/pages"),
    };
  }

  if (exists("components.json")) profile.ui.push("shadcn/ui");
  profile.ui.push(...UI_LIBS.filter(([id]) => has(id)).map(([, label]) => label));

  for (const [id, label] of DATABASES) {
    if (has(id)) profile.database.push({ label, version: version(id), evidence: `package.json: ${id}` });
  }
  const supabase = profile.database.find((d) => d.label === "Supabase");
  if (exists("supabase")) {
    if (supabase) supabase.evidence += ", supabase/ folder";
    else profile.database.unshift({ label: "Supabase", evidence: "supabase/ folder" });
  }
  if (exists("prisma/schema.prisma") && !profile.database.some((d) => d.label === "Prisma")) {
    profile.database.push({ label: "Prisma", evidence: "prisma/schema.prisma" });
  }

  const scripts: Record<string, string> = pkg.scripts ?? {};
  for (const kind of Object.keys(CHECK_SCRIPTS) as CheckKind[]) {
    profile.checks[kind] = CHECK_SCRIPTS[kind].find((s) => s in scripts);
  }

  const hostingFiles: [string, string][] = [
    ["vercel.json", "Vercel"],
    [".vercel", "Vercel"],
    ["netlify.toml", "Netlify"],
    ["wrangler.toml", "Cloudflare"],
    ["wrangler.jsonc", "Cloudflare"],
    ["fly.toml", "Fly.io"],
    ["render.yaml", "Render"],
    ["Dockerfile", "Docker"],
  ];
  profile.hosting = [...new Set(hostingFiles.filter(([f]) => exists(f)).map(([, label]) => label))];

  for (const file of [".env.example", ".env.sample", ".env.local.example", ".env.template"]) {
    if (!exists(file)) continue;
    const names = readFileSync(join(dir, file), "utf8")
      .split(/\r?\n/)
      .map((l) => l.match(/^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=/)?.[1])
      .filter((n): n is string => Boolean(n));
    profile.envNames = [...new Set([...profile.envNames, ...names])];
  }
  return profile;
}

/** How well Specpilot fits the project, and what to sort out. */
export function assessFit(p: Profile): Fit {
  const notes: string[] = [];
  if (p.specpilot) {
    return { level: "unsupported", summary: `Specpilot ${p.specpilot} is already set up here. To take a newer workflow: npx create-specpilot@latest update`, notes };
  }
  if (p.monorepoRoot && p.framework?.id !== "next") {
    return {
      level: "unsupported",
      summary: "This is a monorepo root. Run Specpilot inside the app's own folder (for example apps/web).",
      notes,
    };
  }
  if (p.framework?.id !== "next") {
    const found = p.framework ? `${p.framework.label}${p.framework.version ? ` ${p.framework.version}` : ""}` : "no framework Specpilot knows";
    return {
      level: "unsupported",
      summary: `Specpilot supports Next.js apps today; this project uses ${found}. Packs for websites and other stacks are planned.`,
      notes,
    };
  }

  const hasSupabase = p.database.some((d) => d.label === "Supabase");
  const others = p.database.filter((d) => d.label !== "Supabase").map((d) => d.label);
  if (!hasSupabase) {
    notes.push(
      others.length
        ? `Database: ${others.join(", ")}, not Supabase. The web app rules assume Supabase; /adopt-project records what you use and how the rules apply.`
        : "No database found. The web app rules assume Supabase; /adopt-project asks what the app uses.",
    );
  }
  if (p.next?.router === "pages") notes.push("Pages Router: the web app rules are written for the App Router; /adopt-project notes where they don't apply.");
  if (p.packageManager.name && p.packageManager.name !== "pnpm") {
    notes.push(`Package manager: ${p.packageManager.name}. The rules use pnpm; /adopt-project asks whether to switch (pnpm import) or keep ${p.packageManager.name}.`);
  }
  if (!p.typescript) notes.push("No TypeScript: the rules and checks assume it.");
  const missing = (Object.keys(p.checks) as CheckKind[]).filter((k) => !p.checks[k]);
  if (missing.length) notes.push(`Checks without a script yet: ${missing.join(", ")}. /adopt-project plans them.`);

  const level = hasSupabase && p.next?.router !== "pages" ? "full" : "partial";
  return {
    level,
    pack: "web-app",
    stack: "nextjs-supabase",
    summary:
      level === "full"
        ? "Web app (Next.js + Supabase): Specpilot fits this project."
        : "Web app (Next.js): Specpilot fits, with differences /adopt-project sorts out with you.",
    notes,
  };
}

/** The profile as short lines, for the terminal. */
export function describeProfile(p: Profile): string[] {
  const v = (label: string, version?: string) => (version ? `${label} ${version}` : label);
  const lines: string[] = [];
  if (p.framework) {
    let fw = v(p.framework.label, p.framework.version);
    if (p.next) fw += ` (${p.next.router === "none found" ? "no app/ or pages/ found" : `${p.next.router} router`}${p.next.srcDir ? ", src/" : ""})`;
    lines.push(`Framework   ${fw}`);
  } else lines.push("Framework   none found");
  lines.push(`Language    ${p.typescript ? v("TypeScript", p.typescript) : "JavaScript"}${p.react ? ` · ${v("React", p.react)}` : ""}`);
  const ui = [p.tailwind ? v("Tailwind", p.tailwind) : "", ...p.ui].filter(Boolean);
  lines.push(`UI          ${ui.length ? ui.join(" · ") : "none found"}`);
  lines.push(`Database    ${p.database.length ? p.database.map((d) => v(d.label, d.version)).join(" · ") : "none found"}`);
  if (p.auth.length) lines.push(`Auth        ${p.auth.join(" · ")}`);
  const tools = [p.tooling.eslint && v("ESLint", p.tooling.eslint), p.tooling.prettier && v("Prettier", p.tooling.prettier), p.tooling.boundaries && "boundaries", ...p.tooling.others, ...p.tooling.tests].filter(Boolean);
  lines.push(`Tooling     ${tools.length ? tools.join(" · ") : "none found"}`);
  const checks = (Object.keys(p.checks) as CheckKind[]).map((k) => `${k} ${p.checks[k] ? "✓" : "–"}`).join("  ");
  lines.push(`Checks      ${checks}`);
  lines.push(`Packages    ${p.packageManager.name ? v(p.packageManager.name, p.packageManager.version) : "no lockfile found"}`);
  if (p.hosting.length) lines.push(`Hosting     ${p.hosting.join(" · ")}`);
  if (p.envNames.length) lines.push(`Env names   ${p.envNames.length} in the env example file`);
  lines.push(`Git         ${p.git.repo ? `${p.git.branch ?? "detached"}${p.git.clean ? ", clean" : ", uncommitted changes"}` : "not a repository"}`);
  return lines;
}

/** Tech.md § 1 rows and § 5 checks from what the project really has; the rest stays a template for /adopt-project. */
export function adoptedTechMd(template: string, p: Profile, date: string): string {
  const found = "Found in code";
  const open = "Open";
  const row = (piece: string, choice: string, version: string, status: string, what = "") => `| ${piece} | ${choice} | ${version} | ${status} | ${what} |`;
  const fw = p.framework!;
  const db = p.database;
  const rows = [
    row(
      "Framework",
      `${fw.label}${p.next ? ` (${p.next.router} router${p.next.srcDir ? ", `src/` dir" : ""})` : ""}`,
      fw.version ?? "",
      found,
    ),
    row("UI runtime", "React", p.react ?? "", p.react ? found : open),
    row("Language", p.typescript ? "TypeScript" : "JavaScript", p.typescript ?? "", found),
    row("Styling", p.tailwind ? "Tailwind CSS" : "TBD", p.tailwind ?? "", p.tailwind ? found : open),
    row("UI components", p.ui.length ? p.ui.join(", ") : "TBD", "", p.ui.length ? found : open),
    row(
      "Database / backend",
      db.length ? db.map((d) => d.label).join(", ") : "TBD",
      db.map((d) => d.version).filter(Boolean).join(" · "),
      db.length ? found : open,
      db.map((d) => d.evidence).join("; "),
    ),
    row("Auth", p.auth.length ? p.auth.join(", ") : "TBD", "", p.auth.length ? found : open),
    row("Validation", p.validation.length ? p.validation.join(", ") : "TBD", "", p.validation.length ? found : open),
    row(
      "Lint / format",
      [p.tooling.eslint && "ESLint", p.tooling.boundaries && "ESLint boundaries", p.tooling.prettier && "Prettier", ...p.tooling.others].filter(Boolean).join(", ") || "TBD",
      [p.tooling.eslint, p.tooling.boundaries, p.tooling.prettier].filter(Boolean).join(" · "),
      p.tooling.eslint || p.tooling.prettier || p.tooling.others.length ? found : open,
    ),
    row(
      "Package manager",
      p.packageManager.name ?? "TBD",
      p.packageManager.version ?? "",
      p.packageManager.name ? found : open,
      p.packageManager.name && p.packageManager.name !== "pnpm" ? "The rules use pnpm: /adopt-project asks whether to switch" : "",
    ),
    row("Hosting", p.hosting.length ? p.hosting.join(", ") : "TBD", "", p.hosting.length ? found : open),
  ];

  const run = (script?: string) => (script ? `\`${p.packageManager.name ?? "npm"} run ${script}\`` : "TBD");
  const checkRow = (label: string, kind: CheckKind) =>
    `| ${label} | ${run(p.checks[kind])} | ${p.checks[kind] ? "available (not run yet)" : "missing: /adopt-project plans it"} |`;

  let t = template;
  t = t.replace(
    /^\*\*Status:\*\*.*$/m,
    `**Status:** 🟡 Recorded from the existing code by create-specpilot on ${date}: rows marked *${found}* are facts from package.json and the config files, *${open}* ones weren't found. \`/adopt-project\` confirms them (they become **Decided**) and fills the rest · **Last updated:** ${date}`,
  );
  t = t.replace(/(\|-------\|--------\|---------\|--------\|----------\|\n)(?:\|.*\|\n)+/, `$1${rows.join("\n")}\n`);
  t = t.replace(/\| Type check \| TBD \| planned \(M01\) \|/, checkRow("Type check", "typecheck"));
  t = t.replace(/\| Lint \| TBD \| planned \(M01\) \|/, checkRow("Lint", "lint"));
  t = t.replace(/\| Format \| TBD \| planned \(M01\) \|/, checkRow("Format", "format"));
  t = t.replace(/\| Unit tests \| TBD \| planned \(M01\) \|/, checkRow("Unit tests", "test"));
  t = t.replace(/\| Production build \| TBD \| planned \(M01\) \|/, checkRow("Production build", "build"));
  return t;
}
