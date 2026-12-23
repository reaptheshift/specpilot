---
name: verification-orchestration
description: How the main session runs a verification as the orchestrator - shared run setup, launching task/objective/milestone verifier agents, passing findings down to tasks, writing VERIFICATION.md, and updating statuses. Load in /verify-task, /verify-objective, /verify-milestone and /autopilot. Covers full and light mode.
---

# Verification orchestration

The session that runs a verify command is the **orchestrator**. It never judges the code itself. It prepares one shared environment, launches the verifier agents, collects their results level by level, and writes the reports.

Subagents can't reliably start their own subagents, so the orchestrator launches every level itself and passes results upward:

```
orchestrator (/verify-milestone M02)
├── task-verifier × Verify: yes tasks never verified (parallel) → results
├── milestone-verifier        (gets the results of this run; the independent check of every other task) → result
└── qa-tester                 (after the milestone verifier: real usage, trying to break it) → findings + your tour
    → VERIFICATION.md + status updates + summary to you

objective-verifier: only on request (/verify-objective)
```

**Independent checks happen per milestone, in both modes.** Every task passes the shared checks and its implementer's self-check before it is committed. A task gets its own verifier only when its file says **Verify: yes**: where a silent failure costs money, data, access or security, and where several later tasks build on it (AGENTS.md § 3, **Who verifies what**). When the milestone's tasks are built, the milestone verifier is the independent check of every other task and of the milestone as a whole, and then the QA agent uses it like real people. After their findings are reworked, the same two run again on what changed. A task that passed its own verifier isn't verified again: the milestone verifier reads its recorded result. `/verify-objective` runs only when the user asks for it. A passed task gets a second look only on request (`/verify-task <ID>`, regression mode).

**Voices stay out of reports.** Every verifier and the QA agent end their return block with a `says:` line in their own voice (`crew` skill). It carries no fact: build `VERIFICATION.md`, the findings sections and every status from the other lines, and never copy a `says:` line into a file.

Read the milestone's `**Mode:**` first (missing → full); it changes which agents run, how findings are filed and which statuses move (AGENTS.md § 2).

## 1. Shared run setup (once per run)

1. **Run ID:** `<YYYY-MM-DD>T<HHMM>-<scope>` (e.g. `2026-11-04T1012-M02`). Evidence goes in `.evidence/<run ID>/`.
2. **Base revision:** `git rev-parse HEAD`, plus `git status --short`.
3. **Shared checks:** run every check in `docs/constitution/Tech.md` § Checks once (build, type check, lint, tests). Save the full output to `.evidence/<run ID>/checks.md`. Verifiers read this file instead of re-running the checks.
4. **Running app:** if any task in scope is a UI task or needs the app, start it once in the background, from the production build if possible (the "App for verification" line in `AGENTS.md`, Project-specific notes). If another run may be using the same checkout, follow the `parallel-runs` skill. Wait until it responds and note the base URL. If it won't start, give every verifier the base URL "none"; criteria that need the running app become NOT VERIFIED and the run's verdict can't be PASS.
5. When the run ends, stop the app.

Under `/autopilot` in a shared checkout this setup is done once per check phase, on a quiet tree: no implementer or reworker is running while the checks and the verifiers run. With separate copies it is done once per task, inside that task's copy and the moment the task is built: the checks run there, the app starts there on the copy's port, and the evidence goes to `<main checkout>/.evidence/<run ID>/<task ID>/`, because the copy is deleted when the task lands.

## 2. Launching verifiers

- Launch each verifier with the **Agent** tool using its agent type (`task-verifier`, `milestone-verifier`, `qa-tester`; `objective-verifier` only for `/verify-objective`), in **parallel** within a level (at most the project's parallel limit at a time).
- Verifiers run on the model and effort in their definitions (Opus, medium). Raise them for a single launch only when the user asks, when the task file names another model, or when the item is clearly harder than the rest of its milestone (AGENTS.md § 1), and say so in the summary.
- Give each one only: its ID, mode (tasks), run ID, base URL, the shared check path, and for objective/milestone verifiers the results of the verifiers that ran below them in this run. In a parallel `/autopilot` run in a shared checkout, also the IDs of the other tasks whose uncommitted work is in the tree; with separate copies, the copy's path, the evidence folder and the lock folder. Never pass your own reasoning or the implementers' chat.
- **Which tasks get their own verifier (both modes):**
  - **Verify: yes** and `.REVIEW.md` without a `## Verification (PASS` section after its last report → `review`
  - a task you were explicitly asked to verify (`/verify-task`) → `review` (`.REVIEW.md`) or `regression` (`.QA.md`, `.DONE.md`)
  - every other built task → not launched: the milestone verifier checks it
  - `.TODO.md` / `.BLOCKED.md` / `.REWORK.md` → not launched, reported as **not ready**
- **Objectives** get an `objective-verifier` only in `/verify-objective`, when the user asks for one.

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

- **Tasks after a passed milestone check (full mode):** every `.REVIEW.md` task the milestone verifier covered and found nothing in → `.QA.md` (ready for your tour). Light mode: the files stay `.REVIEW.md` until `/qa`.
- **Objective** `**Status:**` → 🟣 **Verified** only after `/verify-objective` passed; otherwise it follows its tasks and needs no status change.
- **Milestone** `**Status:**` (and its row in `PLAN.md`) → 🟣 **Verified** only if every Verify: yes task passed, the milestone verifier returned PASS, and the QA agent left no fix-in-the-run finding open. Otherwise it stays 🔵 Approved.
- Only you set 🟢 **Done**, after milestone QA and client approval.

## 6. Summary in chat

End with:
- the verdict,
- the hierarchy table (the same as in the report),
- the tasks that got findings (each needs `/rework <ID>` in a new session),
- the manual QA queue,
- the plan gaps.
