# Loxper

An agentic, spec-driven development workflow, built on Claude Code. By Miksadev.

Discovery → project docs → milestones → tasks → implement → verify → rework → manual QA, each step run by a separate agent with fresh context. Extracted from client projects and an app in production.

This project was created with `npx create-loxper`. It has two parts:

- **The spec-driven workflow** (the `core` pack): planners, implementer, verifiers, rework, autopilot, manual QA, the UI check and plan-view.
- **A template**, when the project uses one: `/plan-project` recommends it once it knows your project, and you decide. **Website** (Astro or Next.js, chosen while planning): rules and tested parts for the design system, navigation, forms, languages, SEO, AI agents, a client's admin, testing and launch; no starter app. **Web app** (Next.js + Supabase): coding rules, project skills, the staged workflow for single features (`/plan-feature` → `/validate`), git and deploy agents, and `/setup-project` to refresh the stack.

## The crew

Five robots from the Loxper factory do the work, each with one job and its own voice (`.claude/skills/crew/SKILL.md`):

| Robot | Job | How you hear it |
|-------|-----|-----------------|
| **Sveta** (gold) | Plans with you, decides who goes next, keeps everyone apart | Every command that talks to you. His first line says whether you need to do anything; a clean run ends with "Mir." (peace) |
| **Rade** (orange) | Builds one task exactly as written | "Built." · "Stuck." · "Not mine. Noted." |
| **Toma** (teal) | Verifies with evidence: *neverni Toma*, doubting Thomas | "seen" · "seen failing" · "not seen" · "needs a person" |
| **Vida** (violet) | Uses the product like real people and tries to break it | "Found one." · "Boring. Good boring." |
| **Spasa** (red) | Mends exactly what was found, nothing more | "mended, checks green" · "Tools down." |

When several of one kind work at once they carry their bay's number: Rade 1, Rade 2. Their voice is one line at the end of each report and Sveta's messages; files, reports and facts stay plain.

## Getting started

**Added to an existing project?** Run `/adopt-project` first: it reads the code, whatever it's built with, writes the docs as the project is today, lists the gaps against the rules and lets you choose how far to align. Then `/plan-project <what you want to build next>`.

**A new project:** open it in VS Code with Claude Code and run `/plan-project <your description>`. It talks the idea through with you, says what kind of thing it is and recommends what to start from (one of our templates or none, with the reasons; you decide), asks two rounds of questions, and hands you one plan to approve: the foundation (what it's made of, where it runs, the code layout), PRD, Tech, DB, the milestones and the prerequisites. Read it in the **Plan overview** page (`node .claude/tooling/plan-view/server.mjs`). Once you approve, it sets up the starter project, collects every account and key with you, and asks whether to plan every milestone now or one at a time.

- **From the website template:** the plan recommends Astro or Next.js, the hosting, the database and whether there's an admin, from your answers. After you approve it, an empty project is prepared, and everything is built from the plan, starting with your design system. Work happens on the `staging` branch; `main` is the live site.
- **From the web app template:** the stack is recorded as **Decided** in `docs/constitution/Tech.md` (Next.js, Supabase, shadcn/ui, Tailwind, Zod, pnpm), with its rules, skills and the Next.js MCP installed. The starter app (Supabase clients in `src/lib/supabase/`, session refresh in `src/proxy.ts`, Zod-checked env, the logger, Prettier, ESLint boundaries) is built after you approve the plan, in the layout it chose. Discovery covers the product, the surfaces, the data and outside services; M01 Foundation completes what's missing (local Supabase, UI check, deploy).
- **Without a template:** discovery covers the technology too. The plan proposes the stack, the checks, the folder structure and how changes are proven, and `docs/constitution/Tech.md` records them once you approve.

## Updating Loxper

`npx create-loxper@latest update` takes a newer workflow into this project (`--dry-run` shows what would change). It replaces workflow files you haven't changed, puts the new version of a file you edited into `.loxper/incoming/` for you to merge, and never touches your app code, your docs or your settings. Commit first, then review with `git diff`.

To take Loxper out again: `npx create-loxper@latest remove` deletes the workflow files you never changed and keeps everything else (`--dry-run` first).

`.loxper/manifest.json` records which Loxper version and pack set up the project and a hash of every workflow file, which is how the update tells your edits from its own files. The files listed under `projectOwned` there are yours: an update never replaces them.

## What's in the project

| Path | Pack | What |
|------|------|------|
| `AGENTS.md` | core | The rulebook every agent reads: roles, modes, work order, naming, statuses, criteria rules, sizing, Definition of Done, what agents may and may not do, and a **Project-specific notes** template at the end |
| `CLAUDE.md` | template | The stack guidance and a pointer to `AGENTS.md` |
| `.claude/commands/` | both | The slash commands below |
| `.claude/agents/` | both | Core, the crew: `implementer` (Rade), `reworker` (Spasa), `task-verifier`, `objective-verifier` and `milestone-verifier` (Toma), `qa-tester` (Vida); Sveta is the main session of every command. Web app: `planner`, `reviewer`, `security-auditor`, `tests`, `ui-qa`, `git-agent`, `orchestrator`. The website template adds none |
| `.claude/skills/` | both | Core: `discovery-questions`, `project-foundation`, `prerequisites`, `proof-ladder`, `qa-testing`, `ui-verification`, `verification-orchestration`, `design-quality`, `parallel-runs`, `crew`. Web app: `components`, `feature-docs`, `folder-structure`, `logging`, `nextjs-docs`, `optimistic-ui`, `project-setup`, `skeleton-loading`, `testing`, `validation`. Website: `website-planning`, `project-setup` and the `site-…` skills (`design`, `components`, `motion`, `content`, `seo`, `agents`, `forms`, `services`, `admin`, `testing`). Vendor skills, installed fresh with the web app template (the website template installs the last two): `shadcn`, `supabase`, `supabase-postgres-best-practices`, `vercel-react-best-practices`, `web-design-guidelines`, `find-skills` |
| `.claude/rules/`, `conventions.md`, `validation-preferences.yaml` | template | Website: `design-system`, `markup`, `interaction`, `content`, `site-code`, `delivery`. Web app: always-on coding rules (code writing, simplicity, folder structure, backend placement, env vars, workflow), frontend/server/test rules, staged-agent conventions and validation preferences |
| `.claude/settings.json` | core | Guard rails: force pushes refused, `git push` and PR merges ask. A template brings its own: web app refuses raw Supabase pushes and deploys, website lets agents push only `staging` |
| `.claude/tooling/` | core | A ready `ui-check` (Playwright + axe, screenshots at 6 or 21 viewports, JSON report); M01 copies it into `scripts/` |
| `.claude/tooling/plan-view/` | core | A local 3D view of a milestone's build order and of the agents at work: `node .claude/tooling/plan-view/server.mjs`. Read-only; it has a demo mode that plays a simulated run over the real plan, and `--example` shows a sample plan |
| `docs/constitution/PRD.md`, `Tech.md`, `DB.md` | core | Templates with the sections the commands rely on |
| `docs/discovery/`, `docs/plan/` | core | Empty folders the planners fill |
| `docs/agents/loxper/` | core | This guide |
| `.vscode/` | template | Recommended extensions and editor settings (Prettier on save) |
| `.mcp.json` | template | MCP servers. Website: the framework's docs from setup, the services you use in the Prepare step. Web app: `next-devtools` (version-matched Next.js docs, the running app) from the start; `supabase` (your staging project, read-only) added in the Prepare step |
| `.claude/rules/project/` | yours | The project's own rules, written by `/plan-project` from the approved plan (structure, surfaces; without a template the stack's rules). They win over the general rules, and `update` never touches them |

## Commands

| Command | Agent | What it does |
|---------|-------|--------------|
| `/adopt-project` | A0 Project Adopter | For an app that already existed before Loxper: scans the code, writes PRD/Tech/DB as the project is today, reports the gaps against the rules, records how far to align. Never changes code. Resumable |
| `/plan-project <description>` | A1 Project Planner | An intake conversation, a proposal (what it is, and which template it starts from, if any), two question rounds (~30 + ~15, 4 options each, one ★ with its reason, answer with `1: a` or `accept`), then one plan for your approval: foundation, PRD/Tech/DB with web-verified versions, mode, milestones, prerequisites. Then it sets up the starter project and its rules, collects every prerequisite with you, and asks how to plan the tasks. Resumable |
| `/plan-milestone M02` · `all` | A2 Milestone Planner | Plans one milestone (or every one, in order) into tasks (and objectives in full mode), asks the open questions, adds prerequisites with a step-by-step guide for each one that's yours, checks the permissions the build needs, approves on `approved`. It's the last time you're asked anything before the build |
| `/implement T014` | B Implementer | Builds one task, self-checks, writes the report |
| `/implement M02` | B, batch | Every task of the milestone in order, one fresh subagent each, no verification, no commits |
| `/autopilot M02` · `all` | E Autopilot | Per task: implement → verify → rework (max 2 rounds) → commit, in fresh subagents, every ready task in parallel; with `all`, milestone after milestone (a plan check before each, a milestone check after). Without a scope it takes the next milestone. Anything it needs from you is settled before the first task, in one message; after that it asks nothing |
| `/verify-task T014` | C Verifier | One independent verification with evidence: Verify: yes tasks get it when built, any other task when you ask |
| `/verify-objective M02/O01` | C Verifier | Full mode: the objective as a whole, against its Done when. Tasks that already passed are not verified again |
| `/verify-milestone M02` | C Verifier | The milestone as a whole: end-to-end flows, PRD coverage, a11y, performance, regressions. Tasks and objectives that already passed are not verified again |
| `/rework T014` | D Rework | Fixes only the reported findings, with fresh context |
| `/plan-status` | — | Read-only: where the plan stands, what waits for you, the next command |
| `/qa M02` · `all` | — | Walks you through your tour of the core flows, one sitting per milestone, records your answers, sets `DONE` or files findings, commits the result |

Stack layer (staged workflow, for one feature at a time): `/setup-project` · `/plan-feature` · `/review` · `/security-audit` · `/run-tests` · `/build-e2e-tests` · `/ui-qa` · `/validate` · `/commit` · `/push` · `/deploy-staging`.

## Watch it work

```sh
node .claude/tooling/plan-view/server.mjs            # your plan, live: polls docs/plan/ and git worktrees every 3 s
node .claude/tooling/plan-view/server.mjs --example  # a sample plan with a simulated parallel run
```

Node 20+, no install. Tasks are drawn in waves (what can run together), coloured by status; figures show which agent works on which task: implementers build, verifiers scan, reworkers repair, the orchestrator summons them. Details: `.claude/tooling/plan-view/README.md`.

## The flow in one picture

```
you: description
  └─ /plan-project ── intake ── what it is + template? ── round 1 ── round 2
       ── one plan: foundation · PRD · Tech · DB · milestones · prerequisites ── "approved"
       ── setup: starter project + project rules ── prepare: every key and account, checked
       ├─ one at a time: /plan-milestone M01 ── "approved" ── /autopilot M01 (builds, then runs the milestone check) ── /qa ── 🟢 Done ── M02 …
       └─ all at once:   /plan-milestone all ── "approved" ── /autopilot all ── /qa ── 🟢 Done
```

## The ideas it's built on

- **Spec-driven.** `docs/constitution/PRD.md` (what), `docs/constitution/Tech.md` (how), `docs/constitution/DB.md` (data) and the task file are the spec. Agents don't change them silently; conflicts stop and ask.
- **No agent judges its own work.** Implement, verify and rework are separate agents with fresh context. Verifiers need evidence; reading code is not evidence.
- **Then someone tries to break it.** After a milestone's checks, the QA agent uses it like real people (phone and desktop, long names, double clicks, back in the middle of a flow) and the clear problems are fixed in the same run. Your own check is a short tour of the core flows.
- **Checks where they pay off.** Every task passes the checks and its implementer's self-check; risky tasks, and tasks many others build on, get their own verifier; every milestone gets the milestone verifier and the QA agent, again after their fixes. No layer of verification that only repeats another.
- **Parallel where the plan allows.** Milestones, objectives and task numbers are for people; the build follows only what each task really uses from another. `/plan-milestone` draws that as a build order of waves, and `/autopilot` starts every task whose dependencies are done. Each task is built in its own copy of the project when the project is set up for it, verified the moment it is built, and landed on the working branch as one commit, so nothing is ever built on unverified code.
- **Nothing noticed is lost.** What an agent sees outside its task goes into the milestone's `NOTES.md` and is sorted with you: fix now, your decision, later, or no action.
- **Ask what must be true, not what to build.** Discovery and planning questions have four options and a recommended one, so a whole round answers in one line.
- **Understand first, then ask.** An open conversation about the idea comes before any multiple-choice question; options with a ★ come where the agent is the expert. A ★ always says why, from your answers.
- **Decide, then build.** Nothing is built before you approve the plan: with a template, the starter app comes after, in the layout the plan chose, and the project's own rules (`.claude/rules/project/`) win over the general ones.
- **Prerequisites up front, all of them.** `docs/plan/PREREQUISITES.md` lists every account, key, login, MCP access, dashboard step, permission and content input, with who pays and a check the agent can run. Anything longer than copying a key has a guide in `docs/plan/guides/`: what it is and why, which project to open, each click with its exact label, what you'll see, and how to tell it worked. The agent walks you through it one part at a time. They're all provided and checked before building starts, long-lead items first. Nothing is mocked and nothing blocks halfway.
- **Plain task names.** "The form saves the lead in the mailing list", not "Form backend".
- **Weight matches risk.** Light mode for websites, full mode for apps; independent verification where a silent failure costs money, leads or data.
- **Status lives in the file name.** `T014_slug.TODO.md` → `.REVIEW.md` → `.DONE.md`; `/plan-status` reads it, git history shows it.

## Customize per project

- `AGENTS.md`: the project line at the top, and **Project-specific notes** at the bottom (dev server command, framework docs, machine quirks).
- `docs/constitution/Tech.md` § 5 **Checks**: the real commands. Every agent runs what's listed there, so this is where the stack plugs in.
- `.claude/skills/discovery-questions`: the intake checklist and the question banks, one file per kind of project (`references/kinds/`) and product (`references/products/`).
- `.claude/skills/design-quality`: your design rules.
- Model choice per agent: the `model:` and `effort:` lines in `.claude/agents/*.md` (Opus at medium effort by default) and the table in `AGENTS.md` § 1.

## Requirements

Claude Code with subagents. The UI check needs Node 22.18+ and Playwright's Chromium. The commands assume pnpm in examples; any package manager works once `docs/constitution/Tech.md` § Checks lists the real commands.
