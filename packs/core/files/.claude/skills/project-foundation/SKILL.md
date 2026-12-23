---
name: project-foundation
description: The project's foundation - the readable document that shows the owner what the whole product is made of (surfaces, where it runs, every technology and why, code layout, environments, how it's proven), the project layer of rules planning writes from the approved decisions, and how the starter project is set up after approval, with a template or without one. Load in /plan-project and /adopt-project.
---

# Project foundation

Three things, in this order:

1. **`docs/discovery/foundation.md`**: written with the plan, for the owner to read and approve together with PRD, Tech, DB and the milestones. Plain language: the owner may not be technical.
2. **The setup** (after approval): the starter project, in the approved layout. A check, not a milestone.
3. **The project layer**: `.claude/rules/project/*.md`, the project's own rules from its decisions.

## 1. foundation.md

Write it after the rounds, with every version, price and sign-up step checked on the web (`<!-- verified: <URL>, <date> -->`). The plan viewer (`node .claude/tooling/plan-view/server.mjs`, page "Plan overview") reads these exact headings and table columns: keep them.

````markdown
# Foundation: <Project>

**Status:** 🟡 Proposed (approved with the plan) · **Template:** <Web app (Next.js + Supabase) | Website (Astro or Next.js) | none> · **Written:** <date>

## In one paragraph

<What it is, for whom, where it runs, how it reaches people. 3–5 sentences, no jargon.>

**Fit check:** <what it starts from and why (`brief.md` § Shape). With a template: does everything fit, and how each part it doesn't have gets built.>

## Surfaces

| Surface | Who uses it | Device | Address |
|---------|-------------|--------|---------|
| Website | Visitors, future clients | Phone first | example.com |
| Dashboard | Salon owners and staff | Laptop, tablet | app.example.com |

## Where it runs

```mermaid
flowchart LR
  client["📱 Client<br/>phone browser"] --> app["App<br/>(hosting)"]
  app --> db[("Database")]
```

- **On the user's device:** <…>
- **On <hosting>:** <…>
- **In <backend>:** <…>
- **Outside services:** <…>

## What it's made of

| Piece | What it does for you | Why this one | Cost | Status |
|-------|----------------------|--------------|------|--------|
| Next.js 16.5 | Builds the pages and the private server code | … | Free | From the template |
| Vercel | Hosts the app, a preview link for every change | … | Free while building; ~$20/month in production | Proposed |

## Code layout

<The layout chosen (`discovery-questions` → `references/layout.md`), the answers it rests on, the alternative and why not.>

```text
src/
  app/(site)/        the website
  app/dashboard/     the salon dashboard
  features/<feature>/  one business capability each, used by both
  components/ lib/   shared
```

## Environments

```mermaid
flowchart LR
  local["Local"] --> staging["Staging"] --> prod["Production"]
```

| Environment | Where | What it's for | Data | Outside systems |
|-------------|-------|---------------|------|-----------------|

**How a change reaches people:** <built and checked locally → staging → your approval → production>.

## How we make sure it works

| What | Checked by | When |
|------|-----------|------|

## What you'll need to provide

- P01 <name> · P02 <name> … (from `docs/plan/PREREQUISITES.md`; ⏳ for items with a waiting time)
````

Rules:
- **Status values:** `Decided` (from the template or confirmed in discovery), `From the template`, `Proposed` (the owner confirms it by approving the plan).
- One row per piece the owner would recognize or pay for. Tools only agents notice (formatter, linter) go in one row.
- Costs as the provider states them today, with the plan name; "free while building" when that's true.
- Without a template, the stack is proposed here (`discovery-questions` → `references/technology.md`): the checks, the folder structure and the proof tools are part of the proposal.
- After approval, Tech.md holds what agents build from; foundation.md stays as the record of why.

## 2. Setup, after the plan is approved

Commit the approved plan first (`Plan approved`), so the starter project is a commit of its own: the clean baseline.

**With a template that has a starter app** (`.loxper/manifest.json` → `type` is `web-app`): run the template's setup, which builds the starter app with Loxper's tested code and commits it:

```sh
npx --yes create-loxper@<manifest "loxper" version> setup --yes
```

It needs no credentials. It builds the app in the project root; what the template's `project-setup` skill says about layouts and MCP servers applies (for the web template: `.claude/skills/project-setup/references/layouts.md` and `mcp.md`). When the approved layout is several apps, the first task of M01 moves the app into place by that recipe; say so in M01's Includes.

**With a template without a starter app** (`type` is `website`): there's nothing to copy, on purpose. Follow its `project-setup` skill: the working branch, an empty project with the chosen framework and the checks, the commit `Empty project`. Everything a visitor sees is built from the plan by its tasks.

**Without a template:** run the technology's own starter command for the approved layout (for example `cargo init`, `uv init`, `flutter create .`) in the project root, never over Loxper's files (`.claude/`, `docs/`, `AGENTS.md`, `CLAUDE.md`, `.loxper/`, `.mcp.json`). Check versions on the web first. Make the formatter ignore `.claude/`, `docs/`, `AGENTS.md`, `CLAUDE.md` and `.mcp.json` (Loxper's files must keep their bytes, and agent-written Markdown isn't code). Run what the starter can already run (a build, an empty test run), then commit `Starter project`. Installing the checks and tools is M01's work.

**Ready for parallel building**, right after the starter is committed, so M01's tasks already run each in its own copy and prove their work with the real tools:

1. **The proof tool for each interface** Tech.md § How changes are proven names (`proof-ladder` skill). For web pages, install the UI check this package ships: follow `.claude/tooling/README.md` (copy it into `scripts/`, its dev dependencies at versions checked on npm, the `ui-check` script, Chromium), then run it once against the starter's home page. A tool for another interface that doesn't exist yet stays an M01 task, and the UI tasks that need it depend on that task.
2. **The Project-specific notes in `AGENTS.md`**: how to run the app and the app for verification, the proof tools, the **Worktree setup** (the install command, linking the env files from the main checkout without reading them, any code generation the type check needs), the ports per copy, and what every copy shares (a local database, test accounts). Keep `.claude/worktrees/` out of the type check, the linter and the test runner. Then try it: create one copy (`git worktree add .claude/worktrees/setup-probe -b task/setup-probe`), run the Worktree setup and the type check there, and remove the copy and its branch.
3. Commit `Ready for parallel work`.

The all-checks command and the rest of the notes come from M01's tasks, which update the notes as they add them. Without a template, do this after the starter command, as far as the starter can run.

Either way the setup is a **check**: it passes and commits, or it fails and says why. No approval.

## 3. The project layer

Right after setup, write the project's own rules from the approved decisions. They are the project's files: `update` never touches `.claude/rules/project/`, and **they win over the template's and the core's rules where they differ** (CLAUDE.md says so).

**`.claude/rules/project/structure.md`**, always (≤ 60 lines, no `paths:` so it's always loaded):

```markdown
---
description: This project's structure - surfaces, where code lives, what may import what
---

# Project structure

Decided in the plan (docs/discovery/foundation.md § Code layout). Wins over the general folder rules where they differ.

## Surfaces
| Surface | Code | Address |
|---------|------|---------|

## Where code lives
<The tree, in this project's terms: per surface (route area or app), features, shared code, data access, config.>

## Boundaries
- <What may import what: features never import each other; surfaces compose features; apps import shared packages, never each other.>

## Placement
- <Where new code goes: a page of a surface, a feature used by two surfaces, a component two apps share.>
```

**Without a template, also `.claude/rules/project/<technology>.md`** (≤ 50 lines, `paths:` scoped to the code's files when that's useful): the stack's own rules agents would otherwise guess, in the style of the core rules (one concern each, concrete): error handling, configuration and secrets, module boundaries and how the checks enforce them, naming, the framework's known traps, where its version-matched docs are. Check each against the official docs on the web.

Then update Tech.md § 2 **Folder structure** and § 3 to point at these files, and commit them with the setup (`Project structure rules`).
