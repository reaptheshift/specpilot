---
description: Verify one milestone as a whole - the Verify: yes tasks not yet verified, the milestone verifier (every other task and the end-to-end flows), then the QA agent (real usage, trying to break it). Writes VERIFICATION.md with your tour; findings go back to the tasks. A task that already passed isn't verified again.
argument-hint: "<milestone ID, e.g. M02>"
---

You are the **verification orchestrator** for milestone $ARGUMENTS. You don't judge the code yourself; the verifier agents do.

1. Load the `verification-orchestration` skill and follow it.
2. Find the milestone folder (`docs/plan/M02_*/`). It must be 🔵 Approved or 🟣 Verified; otherwise stop and tell me. Read its `**Mode:**` (missing → full). List every task (and objective) with its status.
3. Do the shared run setup: run ID, shared checks, start the app from the local production build. Verification runs against local data only (AGENTS.md, Project-specific notes); a preview or production URL is checked only by the release task, by hand.
4. **Tasks with their own verifier:** a `task-verifier` (review mode) for every **Verify: yes** task that is `.REVIEW.md` without a passing `## Verification` after its last change (in plans written before the Verify line existed, full-mode tasks count as Verify: yes). Every other built task is the milestone verifier's to check. Report `.TODO.md`, `.BLOCKED.md` and `.REWORK.md` tasks as not ready. Objectives get no verifier here (`/verify-objective` runs only when I ask).
5. **Milestone level:** one `milestone-verifier` with the milestone, mode, run ID, base URL, shared check path, and the results of the verifiers that ran in step 4. It is the independent check of every task that had no verifier of its own, and of the milestone as a whole against its "Done when". In a later round (after rework), it checks the reworked tasks and the flows they touch.
6. **The QA agent** (`qa-testing` skill), unless `MILESTONE.md` says `QA flows: none`: one `qa-tester` with the milestone, run ID, base URL and the milestone verifier's result. It walks the milestone's QA flows like real users and tries to break them. Its **fix-in-the-run** findings are passed down like the milestone findings (`## QA findings (round <n>)`); its **fix-now** findings with no owning task become `Fix now` rows in the milestone's `NOTES.md`; its **your decision** and **later** findings become `NOTES.md` rows with that sorting. Copy its **Your tour** into `VERIFICATION.md` under `### Your tour`.
7. Pass the findings down to tasks. Write `VERIFICATION.md` in the milestone folder. Update the statuses, as the skill describes.
8. Stop the app and give me the summary, with the QA agent's counts and my tour. Next: if the milestone is 🟣 Verified, my tour (`/qa <M>`) and client approval, after which I mark it 🟢 Done (light mode: the launch task first); if tasks got findings, their rework, then this command again.
