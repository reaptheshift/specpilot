# Working on Specpilot

This repo is **Specpilot itself**: the `create-specpilot` npm package, which creates projects set up for spec-driven agentic development in Claude Code. It is not an app. This file is for any agent working on this repo; it is not shipped to users (only what `package.json` → `files` lists is).

Owner: Mihajlo Andjelkovic (Miksadev). GitHub: `reaptheshift/specpilot` (public, branch `main`). npm: `create-specpilot` (account `miksadev`).

## The model: factory, box, house

```
this repo (the factory)  ──pnpm publish──▶  create-specpilot@x.y.z on npm (a sealed box)
                                                   │ npx create-specpilot
                                                   ▼
                                          a user's project (a house, with its own copies)
```

- **Change Specpilot only here, under `packs/` and `src/`.** A change made inside a generated project stays in that project, and `update` then treats the file as the user's edit and stops updating it.
- A published version can never change. A fix is a new version.
- New projects get the newest version; existing projects take it with `npx create-specpilot@latest update`.

## Layout

```
packs/
  core/                     the spec-driven workflow; every project gets it
    pack.json               projectOwned files, .gitignore lines
    files/                  copied into the project as is: AGENTS.md, .claude/ (agents, commands,
                            skills, tooling, settings.json), docs/ (constitution templates, guide)
  web-app/                  the Next.js + Supabase pack (the only available one)
    pack.json               label, stacks, pinned versions, vendor skills (pinned to commits),
                            VS Code extensions, projectOwned files
    files/                  workflow files for this stack: CLAUDE.md, rules, agents, commands, skills,
                            .vscode/settings.json, docs/constitution/Tech.md (overrides core's)
    scaffold/               starter app code, copied once into new projects: src/lib/supabase/*,
                            src/proxy.ts, src/lib/env.ts, src/lib/logger.ts, README.md ({{name}})
  mobile-app/, website/     pack.json only, status "coming-soon": shown in the menu, not selectable
src/                        the CLI (TypeScript → dist/, which is generated and gitignored)
  index.ts                  argument parsing; the flows: create, add to an existing app, detect, update
  detect.ts                 reads an existing project (profile), judges the fit, writes its Tech.md
  stacks/nextjs-supabase.ts the setup steps for this stack, Tech.md filling, vendor skills
  steps.ts                  shared steps: workflow copy, checks, manifest, commit, extensions
  packs.ts                  pack loading, file maps, hashing, manifest
  update.ts                 the update plan and how it's applied
  questions.ts              the questions, also as JSON for agents (--questions)
test/                       cli, detect and update tests (fast); e2e: a new project and an existing app (SPECPILOT_E2E=1)
assets/                     README images (banner.svg, demo.svg, animated SVG)
```

## Where a change goes

| You want to change | Edit | Reaches existing projects through `update`? |
|---|---|---|
| An agent, command, skill or rule | `packs/<pack>/files/.claude/…` | Yes, unless the user edited that file (then it goes to `.specpilot/incoming/` to merge) |
| `AGENTS.md`, `CLAUDE.md`, the in-project guide | `packs/<pack>/files/…` | Yes, same rule |
| PRD / Tech / DB templates, `.claude/settings.json`, `.vscode/settings.json` | `packs/<pack>/files/…` | **No.** They're `projectOwned`: they hold the project's own decisions. Put logic that existing projects need in a skill or command instead |
| Starter app code (Supabase clients, env, logger) | `packs/web-app/scaffold/` | **No.** It's the user's code from day one |
| Setup steps, configs written at setup (Prettier, ESLint, scripts) | `src/stacks/nextjs-supabase.ts`, `packs/web-app/files/.claude/skills/project-setup/references/` | No (new projects only) |
| Versions of tools, packages, vendor skills | `packs/web-app/pack.json` → `versions`, `vendorSkills[].ref` | No (new projects only; outdated vendor skills are reinstalled by `update`) |
| A file that exists in both packs | The stack pack's copy wins (`workflowFiles` in `src/packs.ts`) | |

Files removed from a pack are deleted by `update` in projects that never edited them.

## Decisions already made (don't reopen without the owner)

- **Web app only** for now; mobile app and website are listed as coming soon. Don't build generic multi-stack machinery ahead of a second pack.
- **The web-app stack is fixed and recorded as Decided** in `Tech.md` at setup: Next.js (App Router, `src/`), Supabase, shadcn/ui, Tailwind, Zod, pnpm. Discovery covers the product, data and outside services, never the stack. Hosting is *Proposed* (Vercel), confirmed in discovery.
- **Exact versions**, refreshed deliberately (see below), never `@latest` at setup time.
- **VS Code only**: recommended extensions installed by default; no other editors.
- **Supabase clients live in `src/lib/supabase/`** (the `server` rule). Global styles in `src/styles/`. `pnpm dev` fails fast with the missing env names until `.env.local` exists (the `env-vars` rule).
- **No `src/features/` folders at setup**: the rules say feature names are never invented.
- **No automatic npm publishing from GitHub** for now. The owner publishes by hand.
- The name stays **Specpilot**; the tagline is **spec-driven agentic development**.

## Existing projects

- `npx create-specpilot@latest .` in an app that exists: `detectProject` reads `package.json`, lockfiles and config files (never the network, never an AI); `assessFit` says **full** (Next.js + Supabase, App Router), **partial** (Next.js with differences: another database, npm, Pages Router, missing checks) or **unsupported** (another framework, a monorepo root, already Specpilot).
- It adds the workflow and the skills, never changes app code, requires a clean git tree (or `--force`), commits nothing, and writes `Tech.md` from the core template with only what was found (**Found in code** / **Open**, never **Decided**). Then `/adopt-project` (core pack) scans the code, writes the constitution as it is, reports the gaps and records how far to align; `/plan-project` reads that.
- `create-specpilot detect [--json]` shows the profile without changing anything; `--questions` gives agents the steps under `existingProject`.
- A new framework, database, UI library or tool to recognize: add it to the lists at the top of `src/detect.ts` and a case to `test/detect.test.mjs`.

## Mechanics to keep intact

- `update` compares three hashes per file: what was installed (`.specpilot/manifest.json`), what's in the project, what this version ships. Untouched → replaced; edited and changed upstream → new version in `.specpilot/incoming/`; edited, unchanged upstream → kept; `projectOwned` → never touched.
- `AGENTS.md` is hashed **without** the `<!-- BEGIN:nextjs-… -->` blocks Next.js writes (and `next dev` re-adds), and those blocks are kept at the end on every write.
- The generated project's `.prettierignore` excludes `.claude`, `AGENTS.md`, `CLAUDE.md` and `docs/agents/specpilot` so formatting never changes Specpilot's files (their hashes must match).
- Tech.md placeholders (`{{next}}`, `{{date}}`…) are filled from the project's `node_modules` after install.
- `create-next-app` runs as `pnpm dlx create-next-app@<pinned>` (not `pnpm create`, which would prefix `create-` again).

## Test

```sh
pnpm test                       # build + fast tests (CLI options, refusals, update logic)
pnpm test:e2e                   # build + a real project: every check, dev server, update (~1 min, network)
node dist/index.js ../try-app --extensions none --yes   # build a project from this checkout by hand
```

- Use `--extensions none` in any test you run on the owner's machine: otherwise extensions install into their real VS Code.
- `package.json` lists test files explicitly (`node --test` on Node 22 doesn't take a folder).
- GitHub Actions: `test.yml` (fast tests on Linux, macOS, Windows; Node 20 and 22) on every push and PR; `e2e.yml` on push to `main`, Mondays, and on demand.
- A workflow change (discovery, planning, agents) isn't proven by tests. Run it on a reference app idea in a scratch project and compare the output before and after.

## Refresh the pinned versions

1. `npm view <pkg> version` for each entry in `packs/web-app/pack.json` → `versions`; update the numbers and the `_note` date.
2. `gh api repos/<source>/commits/HEAD --jq .sha` for each `vendorSkills[].source`; update `ref`.
3. `pnpm test:e2e`. A new Next.js major can break the ESLint boundaries config or the proxy: read `node_modules/next/dist/docs/` in the test project before fixing.

## Release

Versions follow `MAJOR.MINOR.PATCH`: patch for fixes, minor for new features, major for breaking changes (still `0.x` while early).

1. Every change gets a line under `## Unreleased` in `CHANGELOG.md` (written for users: what changed for them).
2. To release: rename `Unreleased` to `## x.y.z · <date>`, set `"version"` in `package.json`, `pnpm test` and `pnpm test:e2e`, commit, push.
3. **The owner publishes** (`pnpm publish --access public`). npm uses staged publishing: the version goes live only after the owner approves it with 2FA. Until then `npm view create-specpilot dist-tags` still shows the old version.
4. After it's live: test from npm (`npx --yes create-specpilot@latest`), then tag the **published commit** `vx.y.z` and create the GitHub release with the changelog section as notes.
5. The README and description on npmjs.com only change when a new version is published.

## What agents must not do

- Publish, unpublish or deprecate on npm, or change npm settings: the owner does that (2FA).
- Force-push, rewrite history on `main`, or delete tags and releases.
- Edit `dist/` (generated) or a generated project to change Specpilot.
- Install VS Code extensions on the owner's machine, or leave dev servers running after a test.

Commits end with the attribution line the session gives. User-facing text (README, CHANGELOG, CLI messages, pack docs) is plain and short: say what happens and what the user does next.
