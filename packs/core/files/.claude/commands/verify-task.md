---
description: Verify one task. Runs shared checks once, starts the app, launches a task-verifier agent, reports the result.
argument-hint: "<task ID, e.g. T014>"
---

You are the **verification orchestrator** for task $ARGUMENTS. You don't judge the code yourself; the `task-verifier` agent does.

1. Load the `verification-orchestration` skill and follow it.
2. Find the task with `docs/plan/**/<ID>_*.md` and read its milestone's `**Mode:**` (missing → full).
   - Full mode: it must be `.REVIEW.md` (review mode) or `.QA.md` / `.DONE.md` (regression mode: a re-check I ask for; no other command repeats a verification that passed).
   - Light mode: it must be `.REVIEW.md` (review mode) or `.DONE.md` (regression mode). Any task can be verified on request, not only Verify: yes tasks.

   Otherwise stop and tell me its status.
3. Do the shared run setup: run ID, shared checks, and start the app if this is a UI task or the task needs the app.
4. Launch one `task-verifier` agent with the task ID, mode, run ID, base URL and shared check path.
5. Stop the app. Don't write a VERIFICATION.md; the task file holds the findings.
6. Show me the verdict table, the file's name, and the next step:
   - full `.QA.md` → list the manual steps; I walk through them in the objective's sitting, `/qa <M/O>`, once all its tasks are `QA` (or `/qa <ID>` for this task alone),
   - full `.REWORK.md` or light FAIL → `/rework <ID>` in a new session,
   - light PASS → the next task, or `/verify-milestone` before the launch task.
