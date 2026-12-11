# Project guidance

## Stack

- Target: Next.js App Router + TypeScript + Tailwind + shadcn/ui + Supabase
- Created with `npx create-specpilot`, which installs the workflow, the vendor skills and the Next.js MCP. The **starter app is built after the plan is approved** (`/plan-project` runs `create-specpilot setup`): Next.js, shadcn, Supabase clients, Prettier, ESLint boundaries, in the layout the plan chose. Until then there is no app to run. `/setup-project` refreshes the stack later, or adds what's missing to an app created another way
- **MCP servers** (`.mcp.json`): `next-devtools` (version-matched Next.js docs; the running app's errors and routes) from the start; `supabase` (the project's staging Supabase project, read-only) once the owner provides it in the Prepare step. Use them before guessing: the Next.js docs before App Router, caching or Server Action work, Supabase's tools to inspect tables, logs and advisors
- Package manager: **pnpm** — use `pnpm add`, `pnpm exec`, `pnpm dlx`; never npm, npx, or yarn
- Next.js changes between versions: before App Router, Server Actions, caching or middleware work, read the guide in `node_modules/next/dist/docs/` (`nextjs-docs` rule)

## Always-on principles

Follow `.claude/rules/general/` — `code-writing`, `simplicity`, `folder-structure`, `typescript-react`, `workflow`, `backend-placement`, `env-vars` — and the `nextjs-docs` rule.

**The project's own rules win.** `.claude/rules/project/` holds what the approved plan decided for this project: its surfaces, its layout (one app with areas, or several apps sharing packages), where code lives and what may import what. Where they differ from the template's rules (for example the paths in `folder-structure`), follow the project's rules. The stack and its coding rules stay as they are.

## Two processes

| Work | Process |
| ---- | ------- |
| Small fix or one-off change | Just ask; lint and type check as usual |
| One feature that fits a session or two | Staged workflow (`workflow` rule): `/plan-feature` → implement → `/validate` |
| Large or risky work: many tasks, money, legal rules, the data model | Spec-driven workflow: `/plan-project`, `/plan-milestone`, `/autopilot`, then verification and manual QA in the order the milestone's mode defines |

The spec-driven workflow's rulebook is `AGENTS.md` § **Spec-driven workflow** (roles, modes, work order, statuses, Definition of Done, and **Project-specific notes** for this repo). Before running any of its commands, acting as one of its agents or answering questions about it, read that section. Not every command reads it by itself, and its **Project-specific notes** win over the command and agent files.

Its spec is the constitution in `docs/constitution/`: `PRD.md` (what), `Tech.md` (how), `DB.md` (data), plus the task files in `docs/plan/`. The constitution states what is true and decided and rarely changes. Guide: `docs/agents/specpilot/README.md`.

To watch a milestone being built: `node .claude/tooling/plan-view/server.mjs` (a local 3D view of the task graph and the agents at work; `--example` plays a simulated run).

Staging's Supabase backend (migrations, Edge Functions, their secrets): `node .claude/tooling/supabase-staging.mjs`, the only way agents change it (`project-setup` skill, § 8).

## Database

`docs/constitution/DB.md` is the database orientation: what each table, bucket, RPC and cron job is for, and the rules that must hold. Read it before touching data. Exact structure is generated (Supabase types), never hand-written.

Any change to the schema, a bucket, a cron job or the realtime publication goes: migration → apply to the local database → regenerate the types → update `docs/constitution/DB.md`, all in the same change.

## Claude Code layout

`.claude/` is self-contained: `rules/`, `skills/`, `agents/`, `commands/`, `tooling/`, `conventions.md`, `validation-preferences.yaml`. Edit files in place—nothing is generated or synced. See the `meta/authoring` rule.

## Skills (project)

| Skill              | Use when                                                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `nextjs-docs`      | App Router / Server Actions / caching APIs                                                                                                  |
| `folder-structure` | Where a file goes (details beyond the rule)                                                                                                 |
| `components`       | `.tsx` design, RSC split, a11y                                                                                                              |
| `skeleton-loading` | loading.tsx / Suspense skeletons                                                                                                            |
| `optimistic-ui`    | Instant Server Action feedback                                                                                                              |
| `validation`       | Zod schemas and server parse                                                                                                                |
| `logging`          | Server / Edge logging                                                                                                                       |
| `testing`          | Vitest / Playwright pyramid                                                                                                                 |
| `feature-docs`     | `docs/features/` documentation                                                                                                              |
| `project-setup`    | `/setup-project` — refresh or complete the stack: shadcn, Supabase, Prettier, boundaries, vendor skills, extensions ask, dual-cloud note     |

Spec-driven workflow skills:

| Skill                        | Use when                                                             |
| ---------------------------- | -------------------------------------------------------------------- |
| `discovery-questions`        | `/plan-project`: the intake, the fit check, the question rounds      |
| `project-foundation`         | The foundation document, the starter app setup, the project's rules  |
| `prerequisites`              | The pre-build checklist and the Prepare step                         |
| `proof-ladder`               | How a change is proven: tests, automated proof, your check           |
| `ui-verification`            | Verifying UI: breakpoint sets, checks, evidence, the `ui-check` tool |
| `verification-orchestration` | Running `/verify-*` and `/autopilot` as the orchestrator             |
| `qa-testing`                 | The QA agent: real usage and breaking a finished milestone           |
| `design-quality`             | Every UI task; the app's design tokens and components win over it   |
| `parallel-runs`              | More than one agent in the same checkout                             |

Vendor skills (`shadcn`, `supabase`, `supabase-postgres-best-practices`, `vercel-react-best-practices`, `web-design-guidelines`, `find-skills`) are **not** in the template—`create-specpilot` installs them at pinned versions (`/setup-project skills` refreshes them); reference them **by name only**.

## Agents

Shared conventions: `.claude/conventions.md`. Preferences: `.claude/validation-preferences.yaml`.

Models: every subagent runs on Opus at medium effort, set by `model:` and `effort:` in `.claude/agents/*.md`. The session that orchestrates them stays on the strongest model; `planner`, `git-agent` and `orchestrator` run in that session. A single launch gets a stronger model or a higher effort only when the owner asks, the task names one, or the task is clearly harder than the rest of its milestone (`AGENTS.md` § 1).

| Agent              | Role                                                |
| ------------------ | --------------------------------------------------- |
| `planner`          | profile / feature / plan modes                      |
| `reviewer`         | lint, typecheck, quality, compliance                |
| `security-auditor` | secrets, RLS, authz, validation                     |
| `tests`            | run / write-e2e                                     |
| `ui-qa`            | visual, figma, a11y, runtime perf                   |
| `git-agent`        | status / commit / push / deploy (confirm each step) |
| `orchestrator`     | recommend + run approved set; always writes report  |

Spec-driven workflow agents (run as fresh subagents by its commands):

| Agent                | Role                                                              |
| -------------------- | ----------------------------------------------------------------- |
| `implementer`        | builds one task from its task file; never commits                 |
| `task-verifier`      | checks one task against its criteria, with evidence               |
| `objective-verifier` | full mode: checks that an objective's tasks work together         |
| `milestone-verifier` | end-to-end flows, PRD coverage, a11y, regressions for a milestone |
| `reworker`           | fixes only the reported findings; stops after two rounds          |
| `qa-tester`          | a finished milestone used like real people would, trying to break it; writes your tour |

## Commands

Staged workflow: `/setup-project` · `/plan-feature` · `/review` · `/security-audit` · `/run-tests` · `/build-e2e-tests` · `/ui-qa` · `/validate` · `/commit` · `/push` · `/deploy-staging`

Spec-driven workflow: `/plan-project` · `/plan-milestone` (`all` for every milestone) · `/implement` · `/autopilot` (`all` for the whole project) · `/verify-task` · `/verify-objective` · `/verify-milestone` · `/rework` · `/qa` · `/plan-status`

Checks: the Checks table in `docs/constitution/Tech.md` § 5 (M01 Foundation fills it; typically `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm build`, with `pnpm checks` running them all). Proof of what users see: § 5 **How changes are proven** (`pnpm ui-check` for web pages).
