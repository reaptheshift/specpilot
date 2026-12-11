---
name: verification-orchestration
description: How the main session runs a verification as the orchestrator - shared run setup, launching task/objective/milestone verifier agents, passing findings down to tasks, writing VERIFICATION.md, and updating statuses. Load in /verify-task, /verify-objective, /verify-milestone and /autopilot. Covers full and light mode.
---

# Verification orchestration

The session that runs a verify command is the **orchestrator**. It never judges the code itself. It prepares one shared environment, launches the verifier agents, collects their results level by level, and writes the reports.

Subagents can't reliably start their own subagents, so the orchestrator launches every level itself and passes results upward:

```
orchestrator (/verify-milestone M02)
├── task-verifier × tasks never verified        (parallel)  → results      light mode: only Verify: yes tasks
├── objective-verifier × objectives not yet 🟣   (parallel)  → results      full mode only
└── milestone-verifier                           (gets the results of this run) → result
    → VERIFICATION.md reports + status updates + summary to you
```

**Every level is verified once.** A task is verified when it is built (`/verify-task`, or `/autopilot` right after the implementer). `/verify-objective` judges the objective as a whole and `/verify-milestone` the milestone as a whole; neither launches a verifier for a task or an objective that already passed. The level above reads the recorded result instead: the last verdict section of the task file, the objective's `VERIFICATION.md`. A passed task gets a second look only when the user asks for one (`/verify-task <ID>` on a `.QA.md` or `.DONE.md` file, regression mode).

Read the milestone's `**Mode:**` first (missing → full); it changes which agents run, how findings are filed and which statuses move (AGENTS.md § 2).

## 1. Shared run setup (once per run)

1. **Run ID:** `<YYYY-MM-DD>T<HHMM>-<scope>` (e.g. `2026-11-04T1012-M02`). Evidence goes in `.evidence/<run ID>/`.
2. **Base revision:** `git rev-parse HEAD`, plus `git status --short`.
3. **Shared checks:** run every check in `docs/constitution/Tech.md` § Checks once (build, type check, lint, tests). Save the full output to `.evidence/<run ID>/checks.md`. Verifiers read this file instead of re-running the checks.
4. **Running app:** if any task in scope is a UI task or needs the app, start it once in the background, from the production build if possible (the "App for verification" row in `docs/constitution/Tech.md` § Checks). If another run may be using the same checkout, follow the `parallel-runs` skill. Wait until it responds and note the base URL. If it won't start, give every verifier the base URL "none"; criteria that need the running app become NOT VERIFIED and the run's verdict can't be PASS.
5. When the run ends, stop the app.

Under `/autopilot` in a shared checkout this setup is done once per check phase, on a quiet tree: no implementer or reworker is running while the checks and the verifiers run. With separate copies it is done once per task, inside that task's copy and the moment the task is built: the checks run there, the app starts there on the copy's port, and the evidence goes to `<main checkout>/.evidence/<run ID>/<task ID>/`, because the copy is deleted when the task lands.

## 2. Launching verifiers

- Launch each verifier with the **Agent** tool using its agent type (`task-verifier`, `objective-verifier`, `milestone-verifier`), in **parallel** within a level (at most the project's parallel limit at a time).
- Verifiers run on the model and effort in their definitions (Opus, medium). Raise them for a single launch only when the user asks, when the task file names another model, or when the item is clearly harder than the rest of its milestone (AGENTS.md § 1), and say so in the summary.
- Give each one only: its ID, mode (tasks), run ID, base URL, the shared check path, and for objective/milestone verifiers the results of the verifiers that ran below them in this run. In a parallel `/autopilot` run in a shared checkout, also the IDs of the other tasks whose uncommitted work is in the tree; with separate copies, the copy's path, the evidence folder and the lock folder. Never pass your own reasoning or the implementers' chat.
- **Which tasks (full process):**
  - `.REVIEW.md` → `review` (built, never verified)
  - `.QA.md` / `.DONE.md` → not launched: already verified. `regression` only when the user runs `/verify-task` on that task
  - `.TODO.md` / `.BLOCKED.md` / `.REWORK.md` → not launched, reported as **not ready**
- **Which objectives (`/verify-milestone`, full process):**
  - not 🟣 Verified, and no task left in `.TODO.md`, `.BLOCKED.md` or `.REWORK.md` → launched
  - 🟣 Verified → not launched: already verified
  - the rest → reported as **not ready**
- **Light process:**
  - **Verify: yes** and `.REVIEW.md` without a `## Verification (PASS` section after its last report → `review`
  - a task you were explicitly asked to verify (`/verify-task`) → `review` (`.REVIEW.md`) or `regression` (`.DONE.md`)
  - other `.REVIEW.md` / `.DONE.md` tasks → not launched; the milestone verifier checks them
  - `.TODO.md` / `.BLOCKED.md` → not launched, reported as **not ready**

## 3. Passing findings down

Objective and milestone verifiers don't edit files. For each of their FAILs:
- **Attributed to a task:** append `## Objective findings (round <n>)`, `## Milestone findings (round <n>)` or `## QA findings (round <n>)` (the QA agent's fix-in-the-run findings) to that task file, with the finding, evidence and reproduction steps. Full mode: rename the file to `.REWORK.md`, whatever its status was. Light mode: the file stays (or goes back to) `.REVIEW.md`; the findings section marks it for `/rework`.
- **Attributed to an objective** (no single task): add the finding under **Plan gaps** in the report.
- **Plan gap:** list the proposed task in the report. Planning it is `/plan-milestone`'s job (append-only on a locked milestone).

## 4. VERIFICATION.md

Write the report into the folder of the verified scope: the objective folder for `/verify-objective`, the milestone folder for `/verify-milestone`. `/verify-task` writes no report file; the task file holds its findings. Put the newest round at the top and keep the earlier rounds below it.

```markdown
# Verification — M02 Catalog

## Round <n> — <date> · run <run ID> · base <sha>

**Verdict:** ✅ Verified | ❌ Not verified — <one line why>
**Legend:** ✅ works / according to plan · ❌ doesn't work / not according to plan · ⚠️ manual or not verified · ⏸️ not ready

| Level | Item | Works? | According to plan? | Result | Status change |
|-------|------|--------|--------------------|--------|---------------|
| Milestone | M02 Catalog | ❌ | ⚠️ 1 gap | 2 FAIL · 3 MANUAL | — |
| Objective | M02/O01 Product listing | ✅ | ✅ | all PASS | ⚪ → 🟣 |
| Task | T014 Filter by category | ✅ | ✅ | 6/6 PASS | REVIEW → QA |
| Task | T015 Sort products | ❌ | ✅ | AC3 FAIL (Major) | REVIEW → REWORK |
| Task | T016 Pagination | ⏸️ | — | not ready (TODO) | — |

### Checks
build ✅ · typecheck ✅ · lint ✅ · tests ✅ · ui-check (full) ❌ 2 Major

### Findings
<each FAIL: level, item, severity, evidence, reproduction, attributed to>

### Plan gaps
<none | proposed tasks>

### Manual QA queue
<per task: its numbered MANUAL steps, so you can go through them in one sitting>

### Not verified
<item → why>
```

A task or an objective that passed in an earlier run is listed with its recorded result and `—` under Status change.

## 5. Status updates

- **Objective** `**Status:**` → 🟣 **Verified** only if every task is `DONE` and the objective verifier returned PASS with no plan gaps. Otherwise → 🔴 **Needs work**.
- **Milestone** `**Status:**` (and its row in `PLAN.md`) → 🟣 **Verified** only if every objective is 🟣 (full mode) or every Verify: yes task passed (light mode), and the milestone verifier returned PASS. Otherwise it stays 🔵 Approved.
- Only you set 🟢 **Done**, after milestone QA and client approval.

## 6. Summary in chat

End with:
- the verdict,
- the hierarchy table (the same as in the report),
- the tasks that got findings (each needs `/rework <ID>` in a new session),
- the manual QA queue,
- the plan gaps.
