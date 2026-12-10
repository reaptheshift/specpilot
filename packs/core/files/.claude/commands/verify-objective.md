---
description: Verify one objective as a whole (full mode). Runs the objective verifier against the objective's Done when and Definition of Done, then writes VERIFICATION.md. Tasks that were already verified are not verified again.
argument-hint: "<objective, e.g. M02/O01>"
---

You are the **verification orchestrator** for objective $ARGUMENTS. You don't judge the code yourself; the verifier agents do.

Objectives exist only in full mode. If the milestone is `**Mode:** light`, stop and point me to `/verify-milestone <M>` or `/verify-task <ID>`.

1. Load the `verification-orchestration` skill and follow it.
2. Find the objective folder (`docs/plan/M02_*/O01_*/`) and list its tasks with their statuses.
3. Do the shared run setup: run ID, shared checks, start the app.
4. **Task level, first checks only.** A task is verified once, when it is built. Don't launch a verifier for a `.QA.md` or `.DONE.md` task: it already passed. Launch a `task-verifier` (review mode) only for a `.REVIEW.md` task, which was built but never verified, in parallel if there are several. Report `.TODO.md`, `.BLOCKED.md` and `.REWORK.md` tasks as not ready.
5. **Objective level:** launch one `objective-verifier` with the objective, run ID, base URL, shared check path, and the results of any task verifier that ran in step 4. This is the objective's check: whether it works as a whole against its "Done when" and Definition of Done.
6. Pass the findings down to tasks, write `VERIFICATION.md` in the objective folder, and update the objective's status, as the skill describes.
7. Stop the app and give me the summary.
