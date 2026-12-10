# Tech: <Project>

> **How** it's built: which technologies we use and what for, how the pieces fit, coding conventions, services, prerequisites, run and deploy, checks. It points at the code instead of listing it.
> Part of the project's constitution, with [PRD.md](PRD.md) and [DB.md](DB.md). Only rows marked **Decided** count as decided; everything else is a starting point for discovery.

**Status:** 🟡 Template — `/plan-project` fills it, with every version checked on the web (`<!-- verified: <URL>, <date> -->`) · **Last updated:** <date>

## 1. Tech stack and versions

| Piece | Choice | Version | Status | What for |
|-------|--------|---------|--------|----------|
| Framework | TBD | | | |
| Language | TBD | | | |
| Styling / UI | TBD | | | |
| Database / backend | TBD | | | |
| Hosting | TBD | | | |
| Package manager / build tool | TBD | | | |

## 2. Architecture and project structure

### Where work runs

<What runs where: on the user's device (browser, app, terminal), on a server, in background jobs, in the database.>

### Main flows

<The 2–5 flows that matter, one line each, with where they live.>

### Environments

| Environment | Where | What it's for |
|-------------|-------|---------------|
| Local | the machine | development and every verification |
| Staging / preview | TBD | |
| Production | TBD | |

### Folder structure

<The top-level folders and what goes where: code grouped by feature, shared code apart (`folder-structure` rule), in this technology's own terms. Point at `.claude/rules/` if they define more.>

## 3. Coding conventions

<A short summary of the rules in `.claude/rules/`; the rule files win. Naming, validation, logging, errors, tests.>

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

<Install, env file, services to start, dev server command and port.>

### Checks

The checks the implementer, verifiers and rework agents run. "All checks pass" in AGENTS.md means every available row passes.

| Check | Command | Status |
|-------|---------|--------|
| Type check | TBD | planned (M01) |
| Lint | TBD | planned (M01) |
| Format | TBD | planned (M01) |
| Unit tests | TBD | planned (M01) |
| Production build | TBD | planned (M01) |
| All of the above in sequence | TBD | planned (M01) |
| Tests that use an outside system (AGENTS.md § 3) | behind a switch, kept out of the normal checks | planned when one exists |

### How changes are proven

How the verifiers prove that a change works (`proof-ladder` skill). Rung 1, the checks and tests above, applies to every change. For each interface a user sees or uses, rung 2 is the tool that captures evidence of it, and rung 3 is what only you can confirm (manual QA).

| Interface | Rung 2: automated proof | Command | Rung 3: your check |
|-----------|-------------------------|---------|--------------------|
| TBD (for example web pages, mobile screens, a desktop window, terminal output, camera input) | | | |

### Deploy

<How a change reaches staging and production, and who triggers it.>

## Decisions log

| Date | Decision | Why |
|------|----------|-----|

## Open questions

- TBD
