# The best setup: what to use when

The short version: **light mode by default, full mode only where the data model or money makes it pay, prerequisites before every milestone, and `/autopilot` per milestone.**

## What the first project showed

The workflow ran on a two-page lead funnel (Astro, Cloudflare Workers, an email-marketing API). Two milestones, two different weights:

| | M01 Foundation, full mode | M02 Lead-magnet funnel, light mode |
|---|---|---|
| Tasks | 14, in 5 objectives | 12, flat |
| Verification | every task, every objective, the milestone: about 20 verifier agents | 3 tasks marked Verify: yes, plus one milestone check |
| What verification found | 2 Minor issues | — |
| What found the real bugs | the cheap checks: type check, lint, tests, build, UI check | the same |
| Biggest time loss | 4 of 14 tasks blocked mid-run on keys and logins known since planning | the first build looked "AI-made"; a redesign task followed |

Three lessons, each now built into the package:

1. **Ceremony should follow risk, not habit.** On a website, three levels of verification mostly re-confirmed what the automated checks already proved. → *Light mode*, with **Verify: yes** only on tasks where a silent failure loses money, leads or data.
2. **Blockers were predictable.** Every key, login and dashboard step was listed in Tech.md before any code was written. → *Prerequisites* per milestone, provided before the first task; agents refuse to start without them.
3. **Generated design is recognizable.** → The *design-quality* skill is loaded for every UI task, and planners add one visual-pass task after the first pages exist.

## Pick the mode

| Project | Mode | Why |
|---------|------|-----|
| Landing page, funnel, marketing or content site | **Light** | Tasks are mostly independent pages and components; the risk sits in a few forms and integrations |
| Website that later adds checkout or accounts | **Light**, then **full** for that milestone | Modes are per milestone |
| Web app, SaaS, internal tool, store with accounts or payments | **Full** | Tasks share data and flows; the objective level catches what single tasks can't see |
| Small fix or one-off change in an existing project | **Neither** | Just ask Claude; a plan costs more than the change |

Each level is verified once: a task when it is built, an objective as a whole, the milestone as a whole. `/verify-objective` and `/verify-milestone` don't re-run the task verifiers. You can skip a separate `/verify-objective` for objectives whose tasks don't share a flow; `/verify-milestone` runs the objective check for any objective that has none yet.

## The recommended run

**Website (light):**

1. `npx create-specpilot@latest`, then open the project in Claude Code. The app, its checks and the vendor skills are already set up; M01 Foundation completes what's missing (services, deploy).
2. `/plan-project <the client's brief in your words>` → answer two rounds (`accept` takes every ★) → review the docs → `approved`.
3. Work through `docs/plan/PREREQUISITES.md`: start the **Start now** items (domain verification, KYC) the day the plan is approved, then provide M01's items in one go.
4. `/plan-milestone M01` → `approved` → `/autopilot M01`.
5. Per launch milestone: `/plan-milestone M02` → provide prerequisites → `/autopilot M02` → `/verify-milestone M02` → go-live task → `/qa M02` on real phones (and the Instagram in-app browser if traffic comes from social) → client approval.
6. Anytime: `/plan-status`, and `node .claude/tooling/plan-view/server.mjs` to watch the build order and the agents at work.

**Web app (full):** the same, with `/autopilot` per objective or milestone, `/qa M01/O01` in one sitting once an objective's tasks all reach `QA` (not one sitting per task), `/verify-objective` when its tasks are `DONE`, and `/verify-milestone` before client sign-off.

## Autopilot or step by step?

- **`/autopilot M02`** when the milestone is planned, prerequisites are in, and you trust the plan. Tasks whose dependencies are done run in parallel, so the plan decides the speed: `/plan-milestone` lists only real dependencies and shows the build order (the waves, the widest wave, the longest chain) before you approve. Read that table; a milestone that is one long chain is built one task at a time. One commit per finished task on a work branch; it stops only for you.
- **`/implement M02`** (batch) when you want everything built first and to judge it yourself: no verification, no commits.
- **`/implement T014` by hand** for design-heavy or exploratory tasks (a visual pass, a tricky integration), where you want to see each result before the next one starts.

## Models

The session that orchestrates (autopilot, the verify commands) runs on the strongest model at high effort and only coordinates. Every subagent it launches, the implementer, the reworker and the three verifiers, runs on Opus at medium effort, set in `.claude/agents/*.md`. The orchestrator raises the model or the effort for a single launch when you ask, when the task file says so, or when the task is clearly harder than the rest of its milestone (a recovery or concurrency flow, an untried integration, a rework that medium effort did not fix). Planners stay on the strongest model at extra-high effort; they decide what's built.

## What's new in this package compared with the original project

- Light mode is a first-class mode chosen at `/plan-project`, not a retrofit from M02.
- `/plan-milestone`, `/implement`, `/autopilot`, `/rework`, the verifiers and the verification skill all handle both modes.
- `/implement M02` batch runs are built in.
- New: `/plan-status`, `/qa`, the `design-quality` and `parallel-runs` skills, doc templates, the installer, the UI check tooling bundled.
- Every level is verified once: `/verify-objective` and `/verify-milestone` judge their own level and no longer re-run the task verifiers.
- Manual QA is one sitting per objective (`/qa M02/O01`), not one per task.
- `/autopilot` runs every ready task in parallel: each task in its own copy of the project (a git worktree) when the project has a Worktree setup, otherwise in build phases and check phases in the shared checkout.
- The milestone plan carries a build order drawn as a graph, and dependencies name what is used.
- Notes from the build: what agents notice outside their task goes to `NOTES.md` and is sorted with you in `/qa`.
- Tests that use an outside system stay out of the normal checks.

`/plan-status`, `/qa` and the light-mode paths of `/autopilot` and `/verify-milestone` are written from what worked by hand on the first project but haven't run as commands yet. Watch the first run of each and adjust. The parallel phases of `/autopilot` and the objective scope of `/qa` ran on a 30-task full-mode milestone: four of its build phases had more than one agent, because the plan was nearly a chain, which is why planning for parallel work was added. Separate copies, `NOTES.md` and the build order graph are newer still: the mechanics of a copy were tried by hand (setup, checks, build and app in a copy, an agent editing and committing in one, a squashed landing), but no milestone has been built with them yet. Watch the first run, and use `/autopilot <scope> shared` if it goes wrong.
