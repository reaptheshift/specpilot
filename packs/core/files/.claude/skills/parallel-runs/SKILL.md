---
name: parallel-runs
description: How several agents build one project at the same time without breaking each other's work - a separate copy of the project (a git worktree) per task, landing finished tasks one at a time, locks for what every copy shares, and the rules for the fallback where agents share one working tree. Load in /autopilot, in every implementer, reworker and verifier it launches, and whenever more than one agent works on the same repository.
---

# Parallel runs

`/autopilot` builds every ready task in parallel (AGENTS.md § 3). By hand and in batch `/implement`, one task at a time stays the default unless the user asks for more. There are two ways to keep agents apart, and the orchestrator says in every brief which one the run uses.

| | Separate copies | Shared checkout |
|---|---|---|
| Where a task is built | in its own copy of the project: a git worktree at `.claude/worktrees/<task ID>/` on the branch `task/<task ID>` | in the one working tree everyone shares |
| Used when | the Project-specific notes in `AGENTS.md` have a **Worktree setup** | they don't, or the user asks for it |
| At once | the agent limit (`.specpilot/manifest.json` → `agents`, 10 by default; a lower number in the notes wins) | at most 4 implementers and reworkers, or the agent limit if lower |
| A built task | is checked and verified at once, in its copy | waits until every agent of the phase has stopped: the checks need a quiet tree |
| Two tasks that edit the same file | may run together; the second to land merges the first | never in the same phase |
| The working branch | gets one commit per verified task, one task at a time | gets one commit per verified task, staged from the task's file list |

## What goes wrong without rules

Observed on real projects:
- Dev and preview servers are often **single-instance per checkout**. A second start says "already running", and one agent's `stop` kills another agent's server mid-check.
- Every production build **rewrites the build folder**. A preview server that is already running then serves a stale asset manifest (CSS and JS 404s), and the UI check reports broken pages that aren't broken.
- Two agents running the package manager's `add` at the same time corrupt the lockfile or lose one of the additions.
- A formatter run on the whole repo rewrites files another agent is in the middle of editing.
- A process stopped by name (`pkill <server>`) stops every agent's server, not only yours.
- Tests that sign in to the same outside test system at the same moment fail in ways no task caused, and the failure moves from run to run.
- Two verifiers using the same test account read totals the other one has just changed.
- A fresh copy has no installed packages, no env files and no generated files: the first type check in one failed on types the framework generates.
- A linter started in the main checkout walked into a copy that lives inside it and reported tens of thousands of problems.

## Separate copies

The orchestrator creates each copy from the working branch, prepares it with the project's Worktree setup, and gives it a port. A task is built, checked, verified and reworked inside its copy. When it passes, the orchestrator **lands** it: commit in the copy, bring the copy up to date with the working branch, check again if code came in, then one commit on the working branch. Then the copy and its branch are removed. Tasks land one at a time, so the working branch only ever holds verified work, and no task is built on unverified code. The steps are in `/autopilot` § 2.

`git worktree list` shows every task in flight with its branch. A task's status is the suffix of its task file **inside its copy**; the main checkout still shows the name it had when the task started.

### Rules for an agent working in a copy

Your brief names your **copy** (an absolute path), its **port**, the **evidence folder** and the **lock folder**.

1. **The copy is the project.** Every project file you read or write is under the copy's path, and every command starts with `cd "<copy>" &&`. You start in the main checkout, which holds an older state of the same files: reading there gives wrong answers, and writing there stops your task. Outside your copy you touch only the evidence folder and the lock folder.
2. **Don't move git.** No `checkout`, `switch`, `reset`, `stash`, `rebase`, `merge`, `branch` or `worktree` command, in your copy or anywhere else, and no commit: the orchestrator commits and lands the task. A reworker asked to resolve an open merge edits the conflicted files and stops there; the orchestrator concludes the merge.
3. **Your port only.** Start a server on the port from your brief. Stop what you started by its process ID, never by name.
4. **No lock for your own builds.** The build, the checks, a server and the UI check in your copy are yours alone.
5. **A lock for what every copy shares.** Take the named lock before, and release it after:
   - `database`: any command that migrates or reseeds the shared local database, or regenerates files from it. A command that wipes the shared database is never yours to run: report BLOCKED on "needs a database reset" and the orchestrator runs it when no other task is in flight.
   - `outside-system`: any test or script that talks to an outside system (see **Tests that use an outside system**).
   - any other lock the Project-specific notes name.

   Acquire: `mkdir "<lock folder>/<name>"` (atomic; it fails while the lock is held). If it fails, wait about 20 seconds and try again; give up after 15 minutes and report BLOCKED on "<name> lock held". Release with `rmdir` on the same path, also when your command failed.
6. **Shared test data.** Another verifier may be using the same test account right now. Create the records you need and delete them when you are done. Compare a number on screen with a query made at that moment, not with one you read earlier. Never reset or clean up data you didn't create. **Tests you write follow the same rule:** they assert only about the seed's fixed records and the records they created, never a total over a shared table, because other copies' tests add and remove rows at any moment. A check that fails only on a count that includes other tests' rows is a broken test: fix it in your task if your task wrote it, otherwise report it (never wait and retry until the database is quiet).
7. **Evidence goes to the evidence folder,** never into the copy: the copy is deleted when the task lands.
8. **Packages:** add one inside your copy as usual. The lockfile is merged when the task lands.
9. **Format only your own files**: pass the formatter the paths you changed.
10. **A shared service started from your copy.** If your task must restart a shared local service so that it serves your copy (new local config, a function runtime that mounts your copy's folder), do it under the `database` lock, and say so in your report under **Commands run**: until it is restarted from the main checkout, every other copy uses your version.

**For the orchestrator:** when a task's report says it restarted a shared service from its copy, restart that service from the main checkout, under the `database` lock, as soon as the task has landed or is parked and before its copy is removed. Check that the seed data is still there afterwards.

## Shared checkout

Whenever more than one agent works in the same working tree:

1. **One lock for the heavy steps.** Take the lock before, and release it after, any of: the production build, the all-checks command (it includes the build), starting or stopping a dev or preview server, the UI check, Playwright runs.
   - Acquire: `mkdir <lock path>` (atomic; it fails if the lock exists). If it fails, wait about 20 seconds and try again. Give up after 15 minutes and report BLOCKED on "build lock held".
   - Release: stop any server you started, by its process ID and never by name, then `rmdir <lock path>`.
   - The orchestrator names the lock path in the subagent's brief; every agent in the run uses the same one (`/autopilot` uses `.evidence/build-lock`). A lock left behind by a stopped run is removed by the orchestrator before it launches the first agent.
   - Type check, lint, format check and unit tests don't need the lock; run them freely.
2. **Install shared packages before the fan-out.** The orchestrator reads the tasks, installs every dependency more than one of them needs in one step (versions checked first), then launches the agents. An agent that still needs a new package takes the lock for the install.
3. **Format only your own files**: pass the formatter the paths you changed, never the whole repo.
4. **Stay out of each other's files.** Tasks that run in the same phase must not share files they edit (the milestone's build order, and full mode's "Touches"). The docs are the exception: append to `docs/constitution/Tech.md` in your own short section or table row, and re-read the file right before editing it. The orchestrator keeps two tasks that list the same file out of the same build phase.
5. **Separate ports and output folders** when a tool allows it (for example a build into a folder outside the repo and a preview on its own port), but the lock still applies to servers.
6. **Verifiers don't build.** Under an orchestrator, the shared checks and the app run once for the whole phase; verifiers read `.evidence/<run ID>/checks.md` and use the given base URL.
7. **A neighbor's half-finished work is not your failure.** When the type check, lint or a test fails only in files another task of the run is changing, don't fix, revert or reformat them. Run it again after about a minute. If it still fails only there, record it under **Commands run** with the neighbor's ID and finish your own task; the orchestrator runs the shared checks again on a quiet tree before anything is verified.
8. **One schema change at a time.** Agents share the local database and any generated schema files. Commands that reset, migrate or regenerate them run under the lock, and the orchestrator lets only one task per build phase change the schema.
9. **Shared test data,** as rule 6 for separate copies.

## Rules for both

**One schema change at a time.** Every agent uses the same local database. Only one task that changes the schema is in flight at a time, from its start until it has landed or been committed. Whether other tasks may run beside it is the project's call (Project-specific notes); without a note it runs alone.

**Tests that use an outside system.** A test that talks to a system every agent shares and nobody can reset (a payment or tax test system, an email provider, any third-party API) is not part of "all checks pass". It runs only behind the switch named in `docs/constitution/Tech.md` § Checks, one run at a time under the `outside-system` lock, and only where a task's criteria need it: once by the implementer for its self-check, once by the verifier for evidence. If the project still runs such tests inside its normal checks, take the `outside-system` lock around the whole test command and say so in your report.

**Report it.** In the implementation report under **Commands run**, note when a check ran under a lock, and in a shared checkout what other work was present in the tree ("run under the build lock with T018's in-progress files present"), so a verifier can tell a real failure from a neighbor's half-finished change.

List every file you created, changed, renamed or deleted under `### Files changed`. The orchestrator compares that list with what git shows before it commits the task, and a changed file that no task lists stops the task.
