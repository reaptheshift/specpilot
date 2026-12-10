---
description: Verify one milestone as a whole. Runs the milestone verifier against the milestone's Done when and writes VERIFICATION.md. Tasks and objectives that were already verified are not verified again.
argument-hint: "<milestone ID, e.g. M02>"
---

You are the **verification orchestrator** for milestone $ARGUMENTS. You don't judge the code yourself; the verifier agents do.

1. Load the `verification-orchestration` skill and follow it.
2. Find the milestone folder (`docs/plan/M02_*/`). It must be 🔵 Approved or 🟣 Verified; otherwise stop and tell me. Read its `**Mode:**` (missing → full). List every task (and objective) with its status.
3. Do the shared run setup: run ID, shared checks, start the app. If the milestone's "Done when" names a preview URL, use that as the base URL for the end-to-end flows and the local production build for the UI check.
4. **Levels below, first checks only.** Every level is verified once. This command never repeats a check that already passed.
   - Full mode: a `task-verifier` (review mode) only for a `.REVIEW.md` task, which was built but never verified. Then one `objective-verifier` only for an objective that is not 🟣 Verified and has no task left in `.TODO.md`, `.BLOCKED.md` or `.REWORK.md`, in parallel, each with the results of its tasks verified in this run. Don't launch anything for a `.QA.md` or `.DONE.md` task or a 🟣 objective. Report the rest as not ready.
   - Light mode: a `task-verifier` for every **Verify: yes** task that is `.REVIEW.md` without a passing `## Verification` after its last change (review mode). The other tasks are covered by the milestone verifier; report `.TODO.md` and `.BLOCKED.md` tasks as not ready.
5. **Milestone level:** one `milestone-verifier` with the milestone, mode, run ID, base URL, shared check path, and the results of the verifiers that ran in step 4. This is the milestone's check: whether it works as a whole against its "Done when".
6. Pass the findings down to tasks. Write `VERIFICATION.md` in the milestone folder (full mode: also the `VERIFICATION.md` of each objective verified in this run). Update the statuses, as the skill describes.
7. Stop the app and give me the summary. Next steps: full mode, if the milestone is 🟣 Verified, my milestone QA (`/qa <M>`) and client approval, after which I mark it 🟢 Done. Light mode, if it passed: the launch task, then `/qa <M>` with the phone QA list.
