# Tech: <Project>

> **How** it's built: which technologies we use and what for, how the pieces fit, coding conventions, services, prerequisites, run and deploy, checks. It points at the code instead of listing it.
> Part of the project's constitution, with [PRD.md](PRD.md) and [DB.md](DB.md). Only rows marked **Decided** count as decided; everything else is a starting point for discovery.

**Status:** 🟡 Stack decided by create-specpilot on {{date}}; the rest is a template — `/plan-project` fills it, with every new version checked on the web (`<!-- verified: <URL>, <date> -->`) · **Last updated:** {{date}}

## 1. Tech stack and versions

| Piece | Choice | Version | Status | What for |
|-------|--------|---------|--------|----------|
| Framework | Next.js (App Router, `src/` dir, React Compiler) | {{next}} | Decided | Pages, layouts, Server Components, Server Actions, thin API routes |
| UI runtime | React | {{react}} | Decided | |
| Language | TypeScript (strict) | {{typescript}} | Decided | |
| Styling | Tailwind CSS | {{tailwindcss}} | Decided | Utility classes and design tokens (`src/styles/globals.css`) |
| UI components | shadcn/ui (Base UI primitives) | {{shadcn}} | Decided | Primitives in `src/components/ui/`, added with `pnpm dlx shadcn@<version in Tech.md § 1> add` |
| Database / backend | Supabase: Postgres, Auth, Storage, Edge Functions | CLI {{supabase}} | Decided | Data, auth, files; webhooks, cron and background jobs (`backend-placement` rule) |
| Supabase clients | `@supabase/supabase-js`, `@supabase/ssr` | {{@supabase/supabase-js}} · {{@supabase/ssr}} | Decided | `src/lib/supabase/` (browser, server, proxy) |
| Validation | Zod | {{zod}} | Decided | Env (`src/lib/env.ts`) and every server input (`validation` skill) |
| Lint / format | ESLint + boundaries, Prettier + Tailwind plugin | {{eslint}} · {{eslint-plugin-boundaries}} · {{prettier}} | Decided | Feature boundaries (`folder-structure` rule), formatting |
| Package manager | pnpm | {{pnpm}} | Decided | `pnpm add`, `pnpm exec`, `pnpm dlx`; never npm or yarn |
| Hosting | Vercel (proposed) | | Proposed | Next.js app; confirm in discovery. Supabase hosts the backend |

## 2. Architecture and project structure

### Where work runs

<What runs in the browser, on the server, in background jobs, in the database.>

### Main flows

<The 2–5 flows that matter, one line each, with where they live.>

### Environments

| Environment | Where | What it's for |
|-------------|-------|---------------|
| Local | the machine | development and every verification |
| Staging / preview | a separate Supabase cloud project (free plan) + the host's preview/staging | every change before production |
| Production | a separate Supabase cloud project (Pro plan, daily backups) + the host's production | the live app |

### Folder structure

The project's structure rule (`.claude/rules/project/structure.md`, written from the approved plan) says where each surface and app lives and wins; the `folder-structure` rule and skill define the layout inside one app.

- `src/app/`: routes and composition only (`page`, `layout`, `loading`, `error`, thin API routes)
- `src/features/<feature>/{components,hooks,lib,server,types,utils,tests}/`: one business capability each; features never import each other
- `src/{components,hooks,lib,server,types,utils,styles}/`: shared code, once two or more features need it
- In place once `/plan-project` has built the starter app: `src/lib/supabase/` (browser, server and proxy clients), `src/proxy.ts` (session refresh), `src/lib/env.ts` (Zod-checked env), `src/lib/logger.ts` (`createLogger`), `src/components/ui/` (shadcn), `src/styles/globals.css`
- `supabase/`: migrations, Edge Functions, local config

## 3. Coding conventions

The rules in `.claude/rules/` win; in short: kebab-case files, PascalCase components; Zod `safeParse` on every server input, returning `{ ok: false, error }` for expected failures; `createLogger("<feature>.<action>")` for server logs, never secrets; Row Level Security on every exposed table; user-driven work in Next.js, invisible work (webhooks, cron, provider callbacks) in Supabase.

## 4. External services and integrations

| Service | What for | Account owner | Status |
|---------|----------|---------------|--------|
| TBD | | | |

### Prerequisites (before a milestone's first task)

Everything an agent cannot create itself: credentials, CLI logins, accounts, dashboard steps, content inputs and test resources. `/plan-project` turns this table into the checklist `docs/plan/PREREQUISITES.md` (how to get each item, who pays, how an agent checks it, ticked when provided), and each milestone lists the item IDs it needs. They are provided before `/implement` or `/autopilot` starts that milestone (AGENTS.md § 3).

| Item | Where it goes | Provided by | Needed from |
|------|---------------|-------------|-------------|
| TBD | | | |

## 5. How to run and deploy

### Run locally

`pnpm install` · `cp .env.example .env.local` and fill it in · `pnpm dlx supabase start` (local Supabase, needs Docker; prints the local URL and keys) · `pnpm dev` on http://localhost:3000

### Checks

The checks the implementer, verifiers and rework agents run. "All checks pass" in AGENTS.md means every available row passes.

| Check | Command | Status |
|-------|---------|--------|
| Type check | `pnpm typecheck` | available |
| Lint | `pnpm lint` | available |
| Format | `pnpm format:check` (fix with `pnpm format`) | available |
| Unit tests | TBD | planned (M01) |
| Production build | `pnpm build` | available |
| All of the above in sequence | TBD | planned (M01) |
| Tests that use an outside system (AGENTS.md § 3) | behind a switch, kept out of the normal checks | planned when one exists |

### How changes are proven

How the verifiers prove that a change works (`proof-ladder` skill). Rung 1, the checks and tests above, applies to every change. For each interface a user sees or uses, rung 2 is the tool that captures evidence of it, and rung 3 is what only you can confirm (manual QA).

| Interface | Rung 2: automated proof | Command | Rung 3: your check |
|-----------|-------------------------|---------|--------------------|
| Web pages, in a browser | The UI check: breakpoints, overflow, accessibility, screenshots (`ui-verification` skill) | `pnpm ui-check --base-url <URL> --routes </a,/b> [--set core\|full] --out <dir>` (copied from `.claude/tooling/` in M01; planned) | Real phones and in-app browsers: the launch task's phone QA list |
| Emails, payments, webhooks | Their test or sandbox mode, behind the outside-system switch | TBD (planned when one exists) | The real inbox or dashboard, once |

### Deploy

<How a change reaches staging and production, and who triggers it.>

- **Staging backend (Supabase):** `/verify-milestone` runs it for each verified milestone, before the app deploy: `node .claude/tooling/supabase-staging.mjs push` (migrations, never the seed), `functions <name>…`, `secrets <NAME>…` (values from `.env.staging.local`). `check` shows what's pending and changes nothing.
- **Standing approval for staging's database changes:** <not given yet | given <date>, in <where>: each verified milestone's migrations and functions go to staging without asking>. Production is never covered by it.

## Decisions log

| Date | Decision | Why |
|------|----------|-----|

## Open questions

- TBD
