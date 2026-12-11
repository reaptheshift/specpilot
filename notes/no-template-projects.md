# Notes: projects with and without a template

Temporary working notes (2026-12-10). Not shipped (`package.json` → `files` doesn't list `notes/`). Delete when this work is done and the decisions live in `CLAUDE.md`, the packs and the CHANGELOG.

## The decision

Every project gets the **core**: the spec-driven workflow (milestones → objectives → tasks, the implementer, verifiers, rework, autopilot), for any language or framework.

A **template** is optional and adds, on top of the core, the setup for one technology: the starter app (new projects only), its rules, skills, folder structure, checks and a filled `Tech.md`. Today: Next.js + Supabase. Later: Astro and Next.js websites, CMSs, Flutter, Swift, Kotlin, Rust, desktop apps.

- New project, template: the app is set up, the stack is decided; planning covers the product, data and outside services.
- New project, no template: an empty project with the core; planning also chooses the technology, then sets up the project's own rules and checks.
- Existing project: no template by default; `/adopt-project` learns the code, whatever it is. A template's rules and skills can be added if it fits (never its starter code).

The CLI detects nothing about technologies. It checks only what's true for every project: is the folder empty, is Specpilot already there, does git show uncommitted changes. Tech.md is never pre-filled for an existing project.

## The contract: Tech.md

Core agents never assume a technology. They read `docs/constitution/Tech.md` and do what it says:

- how to install, run and build;
- the checks that must pass (lint, format, typecheck, tests, build): exact commands;
- the folder structure;
- how a change is proven (see "Proving a change" below).

A template arrives with it filled. Without a template, planning (new) or `/adopt-project` (existing) fills it.

## The hard parts

### 1. A project without a template has no rules yet

A template carries years of decisions: rules, folder structure, linters, tests. Without one, agents start with nothing and guess, which is where they hallucinate.

Proposal: a **foundation step** in planning (and in adoption), run by one agent, before any feature work. Its message to the user is "before we build, let's set up the tools that keep the agents honest". It proposes, with ★ recommendations, and after the user's OK writes and sets up:

- **Checks**: the linter, formatter, type checker and test runner for the chosen technology, as exact commands in Tech.md (e.g. Rust: `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`; Python: `ruff format --check`, `ruff check`, `mypy` or `pyright`, `pytest`). Installed and passing in M01, before the first feature.
- **Folder structure by feature**, adapted to the technology (see 3).
- **Rules for this stack**: a `.claude/rules/<stack>.md` with the conventions that matter (error handling, where config and secrets live, how modules talk to each other), short and specific.
- **Docs to trust**: exact versions in Tech.md, and where the agents read the real docs for them (installed package docs, official links), so they don't code from memory of older versions.
- **How changes are proven** (see 4).

In effect the agent writes a small template for this one project. If the same kind of project comes up often, that's the signal to make it a real Specpilot template.

### 2. General rules every project gets (core)

Some rules hold for any code and belong in the core, not in a template:

- Keep it simple; no code for imagined future needs; no dead code.
- Clear names: say what a thing is or does; no abbreviations that need a comment.
- **Small files**: one responsibility per file. Agents tend to put everything in one file; that's hard for humans to review, test and debug. A soft limit (around 300 lines): above it, split by responsibility, or say why not.
- Small functions with one job; errors handled where they can be, never swallowed.
- Secrets only from the environment, never in code or logs.

Several of these exist today in the web-app pack (`rules/general/simplicity.md`, `code-writing.md`, `workflow.md`, `meta/authoring.md`) and need to move to the core, without the Next.js examples.

### 3. Folder structure by feature, for any technology

The web-app structure (code grouped by feature, shared code apart, clear boundaries) works for any technology; only the names change. The foundation step proposes it in the technology's own terms, for example:

| Technology | By feature | Shared |
|---|---|---|
| Next.js (template) | `src/features/<feature>/` | `src/components/`, `src/lib/` |
| Rust | `src/<feature>/mod.rs` (or a crate per feature in a workspace) | `src/common/` |
| Python | `<package>/<feature>/` | `<package>/core/` |
| Django | one app per feature (`<feature>/`) | `core/` app |
| Flutter | `lib/features/<feature>/` | `lib/shared/` |
| Swift (iOS/macOS) | `Features/<Feature>/` | `Shared/` |
| Kotlin (Android) | `feature/<feature>/` | `core/` |
| Tauri / Electron | `src/features/<feature>/` + backend by feature | `src/shared/` |

The existing rule stays: feature names come from the plan, never invented at setup.

### 4. Proving a change outside the browser

What this means: today the verifiers prove UI work by opening the app in a browser at several screen sizes and checking it (the UI check, screenshots as evidence). That only works for web apps. A mobile app, a desktop app, a command-line tool or a camera app has no browser page to open, so the verifier needs another way to prove "this works", or it either can't check or wrongly passes the task.

Proposal: a **proof ladder**. For each kind of change, Tech.md says which rung applies, and the verifier uses the highest rung available:

1. **Automated tests** prove the logic. Always required.
2. **Automated proof of what the user sees**, where a tool exists:
   - web: the browser at breakpoints (today's UI check);
   - Electron / Tauri desktop: the same browser tools drive the app window;
   - mobile: simulator or emulator screenshots (`xcrun simctl io booted screenshot`, `adb exec-out screencap`), flows with Maestro, Flutter integration and golden (screenshot) tests;
   - command line / terminal UI: snapshot tests of the output;
   - hardware input (camera, microphone, sensors): a recorded input as a test fixture (a short video file instead of the live camera), so detection runs on known frames.
3. **Your check**: when nothing above can prove it (the live camera, how it feels on a real device), the verifier doesn't pass the task. It marks it **Needs your check**, with exact steps to try and what you should see; your confirmation is recorded as the evidence.

The rule for verifiers: never pass what wasn't proven; say which rung proved it.

### 5. Quality depends on the checks

Without a template, the verifiers are only as good as the checks the project has. So the core insists: the checks are set up and passing in M01, before the first feature task, and a task isn't done while a check fails. For an existing project with no tests, `/adopt-project` lists that as a gap and plans the first tests around the code that's about to change.

### 6. Testing the no-template path is harder

A template run can be compared with the last one. A no-template run is different each time. So we test it on fixed reference projects (below) and compare the outputs before and after each workflow change.

## Reference projects for stress tests

Small, realistic, and each one pushes the architecture somewhere different:

1. **Rust CLI: `tidy`**, sorts a folder (e.g. Downloads) into subfolders by rules in a TOML file, with `--dry-run` and an undo log. Tests: the core with no UI at all, checks from scratch (clippy, fmt, tests), proof by output snapshots and temporary test folders. Smallest; run first.
2. **Python: motion watcher**, opens the device camera, detects movement (OpenCV frame differences), sends the frame to Claude to describe what happened, keeps an event log (SQLite) and lists it in a small local page or the terminal. Tests: hardware input (recorded video fixtures + your check for the live camera), an outside AI API with a key, Python checks (ruff, pytest), folder by feature.
3. **Django web app**, e.g. a small book club or recipe box with accounts. Tests: a web app without a template (browser proof still works), a different structure (apps per feature), migrations recorded in DB.md.
4. **A messy existing project** (an old one of yours) for `/adopt-project` with no template: does it learn the code, propose a structure, set up checks, without breaking anything?

For each: the plan it writes, the Tech.md it fills, whether the checks are set up before features, how tasks are proven, and what you had to correct.

## Build order

1. CLI: template / no template; existing folder = "has files → add Specpilot?"; remove `detect` and the pre-filled Tech.md. ✓ done (commit 6ef2616)
2. Layers: general rules in core (`code-writing` with the file-size rule, `simplicity`, `folder-structure` by feature); the web assumptions out of core's agents and commands; the `proof-ladder` skill and Tech.md § 5 **How changes are proven** in both. ✓ done (commit 31cb285). Left in the template on purpose: the staged single-feature workflow (planner, reviewer, security auditor, tests, ui-qa, git agent, orchestrator, `/commit`, `/push`): its parts are wired together and to `validation-preferences.yaml`; move it to core as one piece later if no-template projects need it.
3. Planning: the foundation step and technology discovery for projects without a template (new and adopted). ✓ written 2026-12-11, not committed yet: the new `/plan-project` (intake → shape → rounds → one plan → setup → prepare), `discovery-questions` split into `references/` (kinds, products, layout, technology), `project-foundation` and `prerequisites` skills. `/adopt-project` without a template (proposal item 5) is still open. The brief below is kept as background.
4. Stress tests on the reference projects, then release 0.3.0 (CHANGELOG "Unreleased" already describes 1 and 2).

## Step 3 brief (for a fresh session)

Read this section, `CLAUDE.md` (factory) and the files it names. Everything under **Today** was checked in the files on 2026-12-10; everything under **Proposal** is a design to confirm with the owner, not a decision.

### Goal

A project without a template gets, during planning, what a template would have given it: the technology chosen with the owner, the checks, the folder structure by feature, its own stack rules and its proof tools, all written down and set up in M01 before the first feature task. Projects from the template must plan exactly as before.

### How to tell the two apart

- `.specpilot/manifest.json` → `type` is `null` for no template, `"web-app"` for the template.
- `docs/constitution/Tech.md` § 1: the template's rows are **Decided** at setup; without a template they're `TBD` (core template).
- Use Tech.md, not the manifest, as the signal in the commands ("the technology is open while Tech.md § 1 has no Decided rows"): it also covers a template project whose owner changed course, and it's the file agents already read first.

### Today (what the files say)

`packs/core/files/.claude/commands/plan-project.md` (196 lines):
- Step 0.1 reads Tech.md first ("everything already decided there is not asked again") and says "Look at the repo (`package.json`, config files)": JavaScript wording.
- Step 2 "Detect the project type from the description and adapt the question bank." There's no step that decides the technology, and no foundation step.
- Step 4.4 (changed in step 2 of this work) fills § 5 Checks and **How changes are proven**.
- Step 5 **Process mode**: light for websites, landing pages, funnels; full for web apps, SaaS, stores. Nothing for a CLI, library, script, mobile or desktop app. The same table is in `AGENTS.md` § 2.
- Step 5 **M01 is always Foundation**: scaffold, dependencies, checks ("the formatter ignores `.claude/`, `docs/` and `AGENTS.md`"), proof tools, env example, prerequisites, "for a project with a UI: base layout…", "deploy pipeline to a preview/staging environment", the Checks table. Launch milestones end in a **Go live** task (deploy, domain, redirects, phone QA): web-shaped. A CLI or library has a release instead.
- Nothing writes project-specific rules into `.claude/rules/`, though the no-template `CLAUDE.md` (core) already says "Rules planning adds for this project's technology live in `.claude/rules/` too". That promise is unfulfilled.

`packs/core/files/.claude/skills/discovery-questions/SKILL.md` (166 lines):
- "Round 1: the default question bank (**web projects**)": 33 questions in categories A–F. Q1 project type offers only web types. Q10 content, Q11 data store, Q16 rendering, Q25 hosting, Q28 Lighthouse are web-shaped. "Adapting per project type" has one line for "API or mobile".
- ★ rule 4: "The usual Miksadev choice for this project type". There is no usual choice for a Rust CLI or a camera app.
- The format example says "Already decided, not asked: Next.js 16, Supabase, shadcn/ui, Tailwind 4, pnpm". Fine for the template; misleading as the only example.
- "What not to ask: … libraries within an agreed stack". Correct, keep.

`packs/core/files/.claude/commands/adopt-project.md` (96 lines):
- Learns the stack from the code (changed in step 1). The gap report compares with `.claude/rules/`: without a template that's only the three general rules, so gaps in checks, tests and structure show up, but no stack rules are proposed.
- Step 4 options mention "ESLint boundaries … start as warnings" (template-specific) and the package-manager question is now limited to the template.

`packs/core/files/.claude/skills/verification-orchestration/SKILL.md` step 4 "Running app" starts the app and gives verifiers a base URL. For a project with no running app (a CLI) tasks shouldn't "need the app", so it should be skipped. **Unverified**: confirm in the Rust stress test that a CLI task can reach PASS.

Hash safety (`src/update.ts`): Specpilot's files are tracked by hash, so a project formatter must not rewrite them. `plan-project.md` M01 says the formatter ignores `.claude/`, `docs/` and `AGENTS.md`; it should also name `CLAUDE.md` (the template's `.prettierignore` does: `packs/web-app/files/.claude/skills/project-setup/references/prettierignore`).

### Proposal

1. **Technology discovery, only while the technology is open.** In `discovery-questions`, a category **G. Technology**, asked in round 1 only when Tech.md § 1 has no Decided rows:
   - what it is: web app · website · mobile app · desktop app · command-line tool · library · API or service · script or automation · runs on hardware (Q1 widened to these);
   - language and framework; where data lives; how it reaches users (hosting, app stores, package registry, binary releases); test depth.
   - Don't ask what follows from the language (package manager, formatter): the planner decides and lists it under "Already decided" so the owner can object.
   - ★ rule 4 for this category: "the most widely used, actively maintained option for this kind of project, checked on the web today", not "the usual Miksadev choice".
   - Categories A–F: skip or swap the web-only questions for non-web types, as "Adapting per project type" already does for e-commerce.
2. **Foundation proposal**, a new step in `/plan-project` between filling the docs (4) and the milestones (5), only when the technology was open. One message, `discovery-questions` format, ★ on each:
   - **Checks:** linter, formatter, type checker, test runner, build, and the one command that runs them all, as exact commands. The formatter ignores `.claude/`, `AGENTS.md`, `CLAUDE.md`, `docs/agents/specpilot/`.
   - **Folder structure by feature**, as a concrete tree in the technology's terms (core `folder-structure` rule).
   - **Stack rules:** what goes into `.claude/rules/<stack>.md` (≤ 50 lines, the authoring limits in `packs/web-app/files/.claude/rules/meta/authoring.md`): error handling, config and secrets, module boundaries, naming, the framework's traps.
   - **Proof ladder:** one row per interface with its rung-2 tool (`proof-ladder` skill).
   - **Docs to trust:** where agents read version-matched docs for the chosen libraries.
   After approval: write Tech.md § 2 (folder structure), § 3 (conventions), § 5 (checks, How changes are proven) and the rule file; M01 tasks install and configure. The planner writes docs and rules, never application code.
   Rule files written by planning are the project's own: `planUpdate` in `src/update.ts` only looks at files the packs ship or the manifest lists, so `update` never touches them (checked 2026-12-10). Name them so no pack ships the same path: `.claude/rules/project/<stack>.md`.
3. **Process mode** for non-web types (`plan-project.md` step 5 and `AGENTS.md` § 2): light ★ for a CLI, library, script or small tool; full ★ when there's a real data model, accounts, money or several people's data.
4. **M01 and launch, generalized:** "deploy pipeline" → "the way a change reaches users (deploy, release build, package publish)"; "Go live" → "Release" with the type's own final checks and owner's check list.
5. **`/adopt-project` without a template:** the same foundation proposal, starting from what the code already has (keep working tools, propose only what's missing); step 4's options without ESLint-specific wording.
6. **Leave alone:** the template's flow, the CLI (it detects nothing about technology, by decision), the staged single-feature workflow.

### Open decisions for the owner

- Foundation proposal inside `/plan-project` and `/adopt-project` (recommended: no new command to learn), or a separate command both call?
- Can the foundation step install vendor skills for the chosen technology (with `npx skills`, as the template does for its own), or is that left to the owner?
- File size: 300 lines as the soft limit (now in core `code-writing`). Confirm after the stress tests.

### Owner's direction (2026-12-11)

Agreed:
- Three questions, kept apart: **what kind of thing** (web, mobile, CLI…), **which technology**, **what product**. A template answers the first two; the third is always asked.
- `/plan-project` stays one command. Ask the kind before round 1 when it isn't known, and split the question bank into files per kind.
- Design questions: a separate session (`notes/design.md`).

The owner's picture of discovery, to design next (not decided in detail):
- **Understand first, like an agency with a client.** One description isn't enough: follow-up questions about the idea (what it does, who for, business model, paid / free / open source…) until the picture is complete, and only then the detailed rounds (services, integrations).
- **Don't ask a non-technical owner "what is it?" cold.** Without a template, the agent proposes the kind from what it understood, with realistic options and a ★ (e.g. "an installable web app does what you need; a native app only if…"). The owner picks; it's locked in.
- **The foundation is shown, not only written into Tech.md:** one readable document with every technology, why it's there and what it does, where the app runs and is hosted, and the environments (local, staging, production). The owner approves it.

Decided after that:
- **Intake: open questions**, a conversation. **Rounds 1 and 2 stay** as they are: 4 options with a ★ each. The question bank is a floor, not a ceiling: the agent keeps adding the deep, project-specific questions the bank doesn't cover.
- **Template fit check: yes.** With a template, the agent says before round 1 when a need doesn't fit the template.
- **Foundation document:** `docs/discovery/foundation.md` on both paths, approved by the owner, then written into Tech.md. A mock example was reviewed on 2026-12-11 (salon booking app).

Stress tests, in this order: a simple web app with the template; one or two small apps without a template; one existing project (`/adopt-project`).

### How to test step 3

- Fast tests (`pnpm test`) don't cover workflow text. Per `CLAUDE.md`: run it on a reference idea in a scratch project and compare the output before and after.
- Scratch project: `node dist/index.js <scratchpad>/tidy --no-template --extensions none --yes`, then `/plan-project` in Claude Code with the Rust `tidy` idea above. Headless works up to the first stop: `claude -p "/plan-project <idea>" --allowedTools "Read,Write,Edit,Glob,Grep,Bash"` (the prompt goes right after `-p`). Check that round 1 asks the technology questions, the foundation proposal comes before the milestones, and M01 sets up the checks before any feature.
- Regression: the same in a template project (`--type web-app`): round 1 must not ask about technology, and the plan must look like before.

## Open questions

- Which VS Code extensions does a no-template project get? Today: the general ones only (icons, git history, `.env`, CSV, indentation). Could planning recommend the language's extension (rust-analyzer, Python)?

## Later (not planned yet)

- **Autopilot for the whole project:** today `/autopilot` runs one milestone (or objective, or task). A run over every milestone in order would need the milestones planned and approved one after another, and a stop for prerequisites and manual QA between them. Owner: "for later" (2026-12-10).
- **Adopting safely (owner, 2026-12-11):** before `/adopt-project` changes anything big, git must be in place with a saved reference to go back to (a tag), and the databases backed up (a dump of each, kept outside the repository), as prerequisites checked before the first task.
- **Adopting an existing project, in depth:** how Specpilot brings an existing codebase into its own shape (features found and named, the folder structure by feature, stack rules and skills, checks) and how far `/adopt-project` changes the project versus only reporting. Plan it after the stress test on an existing project (owner, 2026-12-11).
- **The CLI's own text in Serbian:** the agents already talk in Serbian (`lang-sr`); the CLI's ~150 messages are English only.
