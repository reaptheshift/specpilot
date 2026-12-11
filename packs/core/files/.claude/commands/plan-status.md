---
description: Read-only status of the plan - milestones, task statuses, what waits for you (prerequisites, blockers, manual QA), and the next command to run.
argument-hint: "[milestone ID, e.g. M02 — optional]"
---

Show where the plan stands. **Read-only:** change no file, run no build, start no server.

Scope: $ARGUMENTS (empty → the whole plan, with detail for the milestones that aren't 🟢 Done).

1. **Where planning stands.** Read `docs/discovery/` and `docs/plan/PLAN.md`, and find the first `/plan-project` step that isn't done, by its table in `.claude/commands/plan-project.md` § 0: intake (no confirmed `brief.md`), shape, round 1, round 2, the plan (`PLAN.md` missing or 🟡 Draft), setup (approved, no `.claude/rules/project/structure.md`), prepare (unticked prerequisites), how to plan the tasks (no `**Build:**` line). Until those are done, that step is the whole answer: say it in one line, what it waits for from me, and **Next command:** `/plan-project`. Otherwise read the rest of `PLAN.md`, including `**Build:**` and `**QA:**`. List task files with `docs/plan/**/T*_*.md` and read each status from the file suffix. For each milestone in scope, read `MILESTONE.md` (status, mode, `## Prerequisites`). Read the ticks in `docs/plan/PREREQUISITES.md`. For light-mode `.REVIEW.md` tasks, look at the last section heading to tell "built, not verified", "verified PASS" and "has open findings" apart.
2. Run `git status --short` and `git log --oneline -10` to show uncommitted work and the last commits, and `git worktree list`: every `task/<ID>` branch is a task in flight in its own copy, and its status is the suffix of its task file inside that copy. Read each milestone's `NOTES.md` if it has one.
3. Print:
   - **Plan:** status, default mode, build (milestone by milestone or whole project) and QA timing, one line per milestone: `ID · name · mode · status · tasks DONE/total`; prerequisites provided `n of m`.
   - **Per milestone in scope:** a table `ID · task · status · Verify · depends on`, with open findings and blockers called out. Under it, **Ready now:** the `.TODO.md` tasks whose dependencies are done, which `/autopilot` would start together, and **In flight:** the tasks that have a copy, with the copy's path, its branch and the status inside it.
   - **Waiting for you:** unticked prerequisites (Start-now items first, then the next milestone's, each with its ID, who provides it and the tasks that need it), `BLOCKED` tasks with their NEEDED line, rework escalations, the manual QA queue by objective (which objectives have every task in `QA` and are ready for one sitting), milestones waiting for client approval, and the notes from the build that have no decision yet (how many, and every Fix now and Your decision in full).
   - **Uncommitted work:** the `git status` summary, if any.
   - **Next command:** the single most useful next step (for example `/plan-project` while planning isn't finished, `/plan-milestone all` or `/autopilot all` for a whole-project build, `/autopilot M02`, `/qa M02/O01`, `/verify-objective M02/O01`, `/verify-milestone M02`, `/plan-milestone M03`), with one line on why.
