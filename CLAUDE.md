# Working on Loxper

This repo is **Loxper itself** (called Specpilot up to 0.5.0): the `create-loxper` npm package, which creates projects set up for spec-driven agentic development in Claude Code. It is not an app. This file is for any agent working on this repo; it is not shipped to users (only what `package.json` → `files` lists is).

Owner: Mihajlo Andjelkovic (Miksadev). GitHub: `reaptheshift/specpilot` (public, branch `main`). npm: `create-loxper` (account `miksadev`); `create-specpilot` is the old name, and its last version (`forwarder/`) only runs `create-loxper`.

**Open work:** `notes/tasks.md`, the owner's list. Tick a box there when it's done and checked.

## The model: factory, box, house

```
this repo (the factory)  ──pnpm publish──▶  create-loxper@x.y.z on npm (a sealed box)
                                                   │ npx create-loxper
                                                   ▼
                                          a user's project (a house, with its own copies)
```

- **Change Loxper only here, under `packs/` and `src/`.** A change made inside a generated project stays in that project, and `update` then treats the file as the user's edit and stops updating it.
- A published version can never change. A fix is a new version.
- New projects get the newest version; existing projects take it with `npx create-loxper@latest update`.

## Layout

```
packs/
  core/                     the spec-driven workflow; every project gets it, with or without a template
    pack.json               projectOwned files, .gitignore lines, general VS Code extensions
    files/                  copied into the project as is: AGENTS.md, CLAUDE.md (no-template version),
                            .claude/ (agents, commands, skills, tooling, settings.json),
                            docs/ (constitution templates, guide)
  web-app/                  the Next.js + Supabase template, with a starter app
    pack.json               label, stacks, pinned versions, vendor skills (pinned to commits),
                            VS Code extensions, projectOwned files
    files/                  workflow files for this stack: CLAUDE.md, rules, agents, commands, skills,
                            .vscode/settings.json, docs/constitution/Tech.md (overrides core's)
    files/.claude/tooling/supabase-staging.mjs  the only way agents change staging's Supabase (migrations, functions,
                            secrets); allowed in the template's settings.json, the raw commands are denied
    scaffold/               starter app code, copied once into new projects: src/lib/supabase/*,
                            src/proxy.ts, src/lib/env.ts, src/lib/logger.ts, README.md ({{name}})
  website/                  the website template (Astro or Next.js, chosen in planning): rules, skills, Tech.md, settings.
                            "starter": false, so there's no scaffold and `setup` refuses. The tested code lives in the
                            skills' Markdown, in blocks marked `file=<path>` or `append=<path>`
  mobile-app/               pack.json only, status "coming-soon": shown in the menu, not selectable
  lang-sr/                  a language pack ("kind": "language", never in the menu): the rule that makes the
                            agents talk to the owner in Serbian; added with --language sr, kept by update
src/                        the CLI (TypeScript → dist/, which is generated and gitignored)
  index.ts                  argument parsing; the flows: create (template or none), setup (the template's
                            starter app, after the plan is approved), add to an existing project, update
  brand.ts                  every name the CLI uses (Loxper, create-loxper, .loxper) and the old ones (LEGACY)
  ui.ts                     the look: the factory palette, the animated intro (the LOXPER pixel title, the crew
                            by name, Sveta in the middle), the closing handoff (the prompt to paste into Claude
                            Code). The CLI never starts Claude Code itself
  stacks/nextjs-supabase.ts the setup steps for this stack (the app is built in .loxper/setup/<name>
                            and moved up), Tech.md filling, vendor skills, the Next.js MCP in .mcp.json
  vendor-skills.ts          installs a template's vendor skills at their pinned commits
  editors.ts                finds VS Code, installs the extensions, checks they're there and retries
  steps.ts                  shared steps: workflow copy, checks, manifest, commit, extensions
  packs.ts                  pack loading, file maps, hashing, manifest
  update.ts                 the update plan and how it's applied; moving a Specpilot project to .loxper/
  remove.ts                 remove: deletes only installed files nobody changed, keeps Next.js's AGENTS.md block
  version.ts                the newest version on npm (1.5 s, never blocks; off in CI and with
                            LOXPER_SKIP_UPDATE_CHECK; the old SPECPILOT_ name works too), version comparison
  i18n.ts                   the CLI's two languages: t(en, sr), Serbian plurals, setLanguage
  prompts.ts                select, multiselect and confirm, with the prompt library's own hints in Serbian too
  questions.ts              the questions, also as JSON for agents (--questions); the template under `advanced`
install.ps1                 the one-line install for Windows PowerShell (not on npm; ASCII only)
scripts/refresh-pins.mjs    the weekly version refresh (.github/workflows/refresh-pins.yml); not shipped
forwarder/                  the last create-specpilot (its own package.json, not shipped with create-loxper): runs
                            create-loxper with the same arguments
test/                       cli, update, language, migrate (Specpilot projects) and forwarder tests (fast); e2e: a
                            template project and an existing Next.js app (LOXPER_E2E=1); website-recipes: takes the
                            code out of the website skills and builds a real Astro and Next.js site from it
                            (LOXPER_E2E=1; its browser part on GitHub or with LOXPER_E2E_BROWSER=1). fixtures/ are the
                            pages around the recipes
assets/                     README images: loxper.png (the hero, drawn with the world page's art by make-hero.mjs),
                            banner.svg and demo.svg (make-assets.py: change the demo when the CLI's output changes);
                            campfire.svg is the source the world's robot sprites were taken from
```

## Where a change goes

| You want to change | Edit | Reaches existing projects through `update`? |
|---|---|---|
| An agent, command, skill or rule | `packs/<pack>/files/.claude/…` | Yes, unless the user edited that file (then it goes to `.loxper/incoming/` to merge) |
| `AGENTS.md`, `CLAUDE.md`, the in-project guide | `packs/<pack>/files/…` | Yes, same rule |
| PRD / Tech / DB templates, `.claude/settings.json`, `.vscode/settings.json` | `packs/<pack>/files/…` | **No.** They're `projectOwned`: they hold the project's own decisions. Put logic that existing projects need in a skill or command instead |
| Starter app code (Supabase clients, env, logger) | `packs/web-app/scaffold/` | **No.** It's the user's code from day one |
| Setup steps, configs written at setup (Prettier, ESLint, scripts) | Web app: `src/stacks/nextjs-supabase.ts`, `packs/web-app/files/.claude/skills/project-setup/references/`. Website: only `packs/website/files/.claude/skills/project-setup/references/` | No (new projects only) |
| A website component, animation, form, or how sites are planned, hosted and tested | `packs/website/files/.claude/skills/` (`site-*`, `website-planning`), then `pnpm test:e2e`: it builds a site from the changed Markdown | Yes |
| Versions of tools, packages, vendor skills | `packs/<template>/pack.json` → `versions`, `vendorSkills[].ref` | No (new projects only; outdated vendor skills are reinstalled by `update`) |
| A rule, skill or agent for every project, any technology | `packs/core/files/…`, written without assuming a stack: read `Tech.md` for commands, checks, structure and proof | Yes |
| Discovery questions | `packs/core/files/.claude/skills/discovery-questions/`: `SKILL.md` (format, ★ rules, which files to read), `references/` (intake, shape, one file per kind and product, layout, technology, follow-ups) | Yes |
| The foundation document, setup after approval, the project layer | `packs/core/files/.claude/skills/project-foundation/`; the template's layouts and MCP servers in `packs/web-app/files/.claude/skills/project-setup/references/` | Yes |
| A file that exists in both packs | The stack pack's copy wins (`workflowFiles` in `src/packs.ts`): core's general `folder-structure` rule, `CLAUDE.md` and `Tech.md` are overridden by the template's | |

Files removed from a pack are deleted by `update` in projects that never edited them.

## Decisions already made (don't reopen without the owner)

- **Nobody chooses a template up front** (the owner, 2026-12-22). The CLI doesn't ask: new and existing projects start without one, also with `--yes`. `/plan-project` recommends a start after the intake (a template or none, always all three shown), and the owner decides; a template that doesn't fit is questioned once, with concrete reasons, then respected and its missing parts planned (`discovery-questions` → `references/shape.md`). For people who already know: **Advanced** on the CLI's last screen, or `--type`. The intake therefore always covers accounts, money, content and design.
- **Template or no template.** The core works for any language or framework on its own; a template (a pack) adds one kind of project's rules, skills and checks, and a starter app when it has one. Two templates for now: web app (Next.js + Supabase) and website (Astro or Next.js); mobile app is listed as coming soon. Core files must not assume a technology: they read `docs/constitution/Tech.md` (the contract: commands, checks, structure, how changes are proven). Work in progress: `notes/no-template-projects.md` (step 3 brief) and `notes/design.md` (design in the workflow, to discuss).
- **The CLI detects nothing about technology.** It checks only what holds for every project: empty folder, Loxper (or Specpilot) already there, git state. The one exception: adding the Next.js template to a project without `next` in `package.json` is refused. `/adopt-project` learns the stack from the code.
- **Decide, then build.** `/plan-project` runs intake → shape (what it is, what it starts from) → two rounds → **one plan, one approval** → setup → prepare (every prerequisite of every milestone before any building) → the owner chooses milestone by milestone or `/plan-milestone all` + `/autopilot all`. A ★ always names its reason; the layout (one app with areas, several apps) is recommended from the answers, never from habit.
- **Ask while planning, never while building.** Everything a run needs from the owner (decisions, approvals, prerequisites, permissions) is settled in planning or in `/autopilot`'s one message before the first task; once tasks start, nothing asks. Setup steps that are the owner's come with a step-by-step guide (`docs/plan/guides/`) that explains what and why. Fewer questions never comes at the cost of the checks, verifiers or proof.
- **With a template, the starter app is built after the plan is approved** (`create-loxper setup`, run by `/plan-project`), never at create: nothing exists before the decisions. The project's own rules go in `.claude/rules/project/` (written by planning, never touched by `update`) and win over core and template rules. Template rules use layout-neutral path patterns (`**/src/…`).
- **The web-app stack is fixed and recorded as Decided** in `Tech.md` at create: Next.js (App Router, `src/`), Supabase, shadcn/ui, Tailwind, Zod, pnpm. Discovery covers the product, data and outside services, never the stack (without a template, discovery covers the stack too). Hosting is *Proposed* (Vercel), confirmed in discovery.
- **The website template has no starter app** (the owner's decision, don't add one). Setup makes an empty project after approval; pages and components are built by tasks, design system first. `/plan-project` recommends Astro or Next.js. Work happens on `staging`, `main` is live and only the owner merges into it. Every form is saved, then emailed. A client's site gets an admin (Payload, its own small Next.js app); Loxper never builds a CMS inside a client's project. Background: `notes/website-template.md`, `notes/website-admin.md`.
- **The template can change until the app exists:** `update --type <id>` or `--no-template`, refused once there's a `package.json`.
- **Exact versions**, refreshed deliberately (see below), never `@latest` at setup time. A website's versions are looked up on npm at setup, pinned exactly and recorded in its Tech.md.
- **VS Code only**: recommended extensions installed by default; no other editors. Core's general ones at create, a template's own when it's added (`extensions` in the manifest remembers the owner's yes).
- **Windows is a first-class target.** PowerShell refuses script files by default, so printed commands use `npx.cmd` there (`NPX`/`RUN` in `src/brand.ts`) and never `&&`. `install.ps1` is served from `main` on GitHub: a change to it is live on push, without a release. Renaming the GitHub repository changes its address: update it in `install.ps1`, the README and the CHANGELOG.
- **Supabase clients live in `src/lib/supabase/`** (the `server` rule). Global styles in `src/styles/`. `pnpm dev` fails fast with the missing env names until `.env.local` exists (the `env-vars` rule).
- **No `src/features/` folders at setup**: the rules say feature names are never invented.
- **No automatic npm publishing from GitHub** for now. The owner publishes by hand.
- **The name is Loxper** (chosen 2026-12-15; Specpilot until 0.5.0; don't reopen it). The tagline is **spec-driven agentic development**.
- **The crew:** the five agents are robots with names and voices: Sveta (orchestrator: every main-session command), Rade (implementer), Toma (verifiers), Vida (QA agent), Spasa (reworker). Their voices are defined once in `packs/core/files/.claude/skills/crew/SKILL.md`; each agent file has a short version and a `says:` line in its return block. The voice never goes into a file, a brief or a fact: the job decides, the voice only sounds.
- **Languages:** the agents talk to the owner in English or Serbian (the `lang-sr` pack). Code, commits and `docs/` stay in English. The CLI speaks the same language, and switches the moment it's chosen (the owner, 2026-12-22): the language is the first question, before the git check, and `update`, `remove` and `setup` use the one in the project's manifest. Every text the CLI shows goes through `t(en, sr)` in `src/i18n.ts`, both languages side by side; a pack's labels and hints have theirs under `sr` in `pack.json`. In Serbian: *ti*, no form that tells the owner's gender, step titles as nouns ("Dodavanje …"). English on purpose: `--help`, `--questions` (agents read it), commit messages, file names. `test/language.test.mjs` fails on a text that skips `t()`.

## Existing projects

- `npx create-loxper@latest .` in a folder with files (or a prompt, when run with no folder inside a repository root): requires a git repository with a clean tree (or `--force`), adds the workflow, never changes code, commits nothing. No template by default (`--type web-app` adds the template's rules and skills, never its scaffold).
- `Tech.md` is always the blank core template in an existing project, even with a template: `/adopt-project` (core pack) reads the code, writes the constitution as it is, reports the gaps and records how far to align; `/plan-project` reads that.
- The manifest's `type` is the template's pack id, or `null` for no template; `update` then uses the core only.
- `--questions` gives agents the steps under `existingProject`.

## Mechanics to keep intact

- `update` compares three hashes per file: what was installed (`.loxper/manifest.json`, key `loxper`), what's in the project, what this version ships. Untouched → replaced; edited and changed upstream → new version in `.loxper/incoming/`; edited, unchanged upstream → kept; `projectOwned` → never touched.
- `AGENTS.md` is hashed **without** the `<!-- BEGIN:nextjs-… -->` blocks Next.js writes (and `next dev` re-adds), and those blocks are kept at the end on every write.
- The generated project's `.prettierignore` excludes `.claude`, `docs`, `AGENTS.md`, `CLAUDE.md`, `.loxper` and `.specpilot` so formatting never changes Loxper's files (their hashes must match).
- **Specpilot projects (legacy):** every command recognises `.specpilot/manifest.json` (`findProject` in `src/packs.ts`). Only a full `update` moves it to `.loxper/` (`migrateLegacy`, `scanLegacy` in `src/update.ts`); shipped files that moved are planned as moves (`MOVED_PATHS` in `src/brand.ts`). All names live in `src/brand.ts`. `test/migrate.test.mjs` covers every path, and its last test fails when `specpilot` appears anywhere in `src/` or `packs/` outside the files that handle old projects. The first `create-loxper` version must stay above 0.5.0, or old manifests read as newer.
- Tech.md placeholders (`{{next}}`, `{{date}}`…) are filled from the project's `node_modules` by `setup`; the planner leaves them in place until then.
- `setup` builds the app in `.loxper/setup/<name>` (create-next-app wants an empty folder and names the package after it), moves it up without replacing Loxper's files (AGENTS.md gets Next.js's block appended, `.gitignore` gets both sets of lines), then installs.
- The template's `.prettierignore` ignores `docs/` too: agent-written Markdown would otherwise fail `format:check`.
- `create-next-app` runs as `pnpm dlx create-next-app@<pinned>` (not `pnpm create`, which would prefix `create-` again).

## Test

```sh
pnpm test                       # build + fast tests (CLI options, refusals, update logic)
pnpm test:e2e                   # build + real projects: create, setup, every check, dev server, update, and sites from the website recipes (~2 min, network)
node dist/index.js ../try-app --extensions none --yes   # build a project from this checkout by hand
node dist/index.js setup ../try-app --yes   # then its starter app, as /plan-project does after approval
```

- Use `--extensions none` in any test you run on the owner's machine: otherwise extensions install into their real VS Code.
- `package.json` lists test files explicitly (`node --test` on Node 22 doesn't take a folder).
- GitHub Actions: `test.yml` (fast tests on Linux, macOS, Windows; Node 20 and 22) on every push and PR; `e2e.yml` on push to `main`, Mondays, and on demand.
- **After every push, check the results** (`gh run list --limit 4`). Windows runs only there: a Windows-only failure (like unquoted arguments through `cmd.exe`) never shows up on a Mac.
- A workflow change (discovery, planning, agents) isn't proven by tests. Run it on a reference app idea in a scratch project and compare the output before and after.

## Refresh the pinned versions

Every Monday, `.github/workflows/refresh-pins.yml` does this by itself: `scripts/refresh-pins.mjs` takes the newest versions and vendor-skill commits, the job runs `pnpm test` and `pnpm test:e2e`, and opens a pull request when they pass (an issue when they fail: then upgrade by hand as below). Needs Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests". See what's outdated any time: `node scripts/refresh-pins.mjs --dry-run`.

By hand:

1. `node scripts/refresh-pins.mjs` (it updates the numbers, the refs and the `_note` date in every pack; `--dry-run` shows the plan first).
2. `pnpm test:e2e`. A new Next.js major can break the ESLint boundaries config or the proxy: read `node_modules/next/dist/docs/` in the test project before fixing.

## Release

Versions follow `MAJOR.MINOR.PATCH`: patch for fixes, minor for new features, major for breaking changes (still `0.x` while early).

1. Every change gets a line under `## Unreleased` in `CHANGELOG.md` (written for users: what changed for them).
2. To release: rename `Unreleased` to `## x.y.z · <date>`, set `"version"` in `package.json`, `pnpm test` and `pnpm test:e2e`, commit, push.
3. **The owner publishes** (`pnpm publish --access public`). npm uses staged publishing: the version goes live only after the owner approves it with 2FA. Until then `npm view create-loxper dist-tags` still shows the old version. The first Loxper release: publish `create-loxper` first, then `forwarder/` (`cd forwarder && pnpm publish --access public`), then deprecate older `create-specpilot` versions with a pointer to `create-loxper` (never unpublish: projects that haven't moved over run their own pinned version).
4. After it's live: test from npm (`npx --yes create-loxper@latest`), then tag the **published commit** `vx.y.z` and create the GitHub release with the changelog section as notes.
5. The README and description on npmjs.com only change when a new version is published.

## What agents must not do

- Publish, unpublish or deprecate on npm, or change npm settings: the owner does that (2FA).
- Force-push, rewrite history on `main`, or delete tags and releases.
- Edit `dist/` (generated) or a generated project to change Loxper.
- Install VS Code extensions on the owner's machine, or leave dev servers running after a test.

Commits end with the attribution line the session gives. User-facing text (README, CHANGELOG, CLI messages, pack docs) is plain and short: say what happens and what the user does next.
