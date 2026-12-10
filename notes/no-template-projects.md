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

1. CLI: template / no template; existing folder = "has files → add Specpilot?"; remove `detect` and the pre-filled Tech.md. ✓ done
2. Layers: general rules in core (code-writing with the file-size rule, simplicity, folder-structure by feature); the web assumptions out of core's agents and commands; the `proof-ladder` skill and Tech.md § 5 How changes are proven in both. ✓ done. Left in the template on purpose: the staged single-feature workflow (planner, reviewer, security auditor, tests, ui-qa, git agent, orchestrator, `/commit`, `/push`): its parts are wired together and to `validation-preferences.yaml`; move it to core as one piece later if no-template projects need it.
3. Planning: the foundation step for no-template projects (new and adopted); discovery asks about the technology only when there's no template.
4. Tests, README, CHANGELOG, `CLAUDE.md` (the "web app only" decision changes).
5. Stress tests on the reference projects.

## Open questions

- Is the foundation step part of `/plan-project` and `/adopt-project`, or its own command (`/setup-foundation`) they both call?
- File size limit: 300 lines as the soft default?
- Which VS Code extensions does a no-template project get (only general ones: icons, git history, .env)?
