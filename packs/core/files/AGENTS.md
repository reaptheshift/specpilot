# Spec-driven workflow (Loxper)

<Project name>: <one line: what it is, who it's for, and the stack>. <!-- /plan-project fills this line if it is still a placeholder -->

Pick the process by the size and risk of the work:

| Work | Process |
|------|---------|
| Small fix or one-off change | Just ask. Lint and type check run as usual |
| One feature that fits a session or two | Staged workflow, if it is installed: `/plan-feature` → implement → `/validate` (`workflow` rule). Otherwise just ask |
| Large or risky work: many tasks, money, legal rules, the data model | Spec-driven workflow below: `/plan-project`, `/plan-milestone`, `/autopilot`, then verification and manual QA in the order the milestone's mode defines (§ 3) |

The spec-driven workflow runs in Claude Code: its commands, agents and skills live in `.claude/`.

How to choose a mode: § 2. What the pack contains and the commands: [docs/agents/loxper/README.md](docs/agents/loxper/README.md). Project adaptations are in **Project-specific notes** at the end of this file; they win where they differ from the general rules.

## Project docs (the "constitution")

Every agent reads the docs relevant to its job before doing anything, and every task respects them. This is spec-driven development: the docs and the task file are the spec, code follows them, and a change to the spec happens in the docs first.

| File | What it holds |
|------|---------------|
| [docs/constitution/PRD.md](docs/constitution/PRD.md) | **What** we build and why, in product terms: users, business model, features by status (Live, In progress, Planned), out of scope, success measures. Short and non-technical |
| [docs/constitution/Tech.md](docs/constitution/Tech.md) | **How** it's built: which technologies we use and what for, how the pieces fit, coding conventions, services, prerequisites, run and deploy, checks. It points at the code instead of listing it |
| [docs/constitution/DB.md](docs/constitution/DB.md) | Data orientation: what each table, bucket, function and scheduled job is for, the rules that must hold, naming, migrations. Where the stack generates exact structure (types, schema dumps), DB.md points at it instead of repeating it |
| `docs/discovery/` | Why decisions were made: your description, the confirmed brief, the discovery answers, and `foundation.md` (what the product is made of, where it runs, the code layout) |
| `docs/plan/` | The plan: milestones → (objectives →) tasks (see **Plan structure and naming**) |
| `docs/features/<slug>/` | Feature docs, if the project keeps them (scope, flows, acceptance criteria). Tasks link to them; they are updated when a feature is done (`feature-docs` skill) |
| `.claude/rules/` | The coding rules: general ones, the template's (if any), and the project's own in `.claude/rules/project/`, written from the approved plan. **Project rules win** where they differ. [docs/constitution/Tech.md § 3](docs/constitution/Tech.md#3-coding-conventions) summarizes them; the rule files win |

If a task conflicts with these docs, stop and ask instead of guessing.

## 1. Agent roles

Each step runs **in a new session** (or, under `/autopilot` and batch `/implement`, in a fresh subagent), so no agent judges its own work and none carries stale context.

**The crew.** Five robots from the Loxper factory do these jobs, each with its own voice (`crew` skill): **Sveta** (gold) is the orchestrator and every command that talks to you; **Rade** (orange) builds; **Toma** (teal) verifies; **Vida** (violet) tries to break it; **Spasa** (red) mends what was found. When several of one kind work at once they carry their bay's number: Rade 1, Rade 2. A robot's voice is one `says:` line in its return block and Sveta's messages to you; it never changes a report's format, a file or a fact.

| Agent | Command | Job | Never does |
|-------|---------|-----|------------|
| **A0 · Project Adopter** (Sveta) | `/adopt-project` | For a project that already exists: scans the code, writes PRD, Tech and DB as the project is today, reports the gaps against the rules, records how far you want to align; then hands over to A1 | Change application code, fix gaps itself, plan milestones |
| **A1 · Project Planner** (Sveta) | `/plan-project` | Intake conversation → what it is and which template it starts from, if any → two question rounds → one plan (foundation, PRD, Tech, DB, mode, milestones, prerequisites) → your approval → sets up the starter project and the project rules → collects every prerequisite with you → asks how to plan the tasks | Plan tasks, write application code |
| **A2 · Milestone Planner** (Sveta) | `/plan-milestone M02` · `/plan-milestone all` | Plans one milestone (or every one, in order) into tasks (and objectives in full mode), asks the open questions, approves it with you | Write code, edit a locked milestone |
| **B · Implementer** (Rade) | `/implement T014` · `/implement M02` | Builds one task (or every task of a milestone, in order, one subagent each), does its own setup, self-checks, writes the implementation report | Change scope, criteria or decisions |
| **C · Verifiers** (Toma) | `/verify-task T014` · `/verify-objective M02/O01` · `/verify-milestone M02` | The session orchestrates; `task-verifier` (Verify: yes tasks, when built), `milestone-verifier` (the milestone check, covering every other task) and `objective-verifier` (only on request) judge with evidence. A check that passed isn't repeated | Edit code, criteria or decisions; repeat a check that already passed |
| **D · Rework** (Spasa) | `/rework T014` | Fixes only the reported findings, with fresh context | Add features, change criteria |
| **F · QA agent** (Vida) | in `/verify-milestone` (and `/autopilot`'s milestone check) | Once per finished milestone, after the milestone verifier: uses the product like real users on phone and desktop, tries to break its QA flows, sorts what it finds (fixed in the run, your decision, later) and writes your short tour | Edit code, pass or fail a task, repeat the verifiers' checks |
| **E · Autopilot** (Sveta) | `/autopilot all` · `/autopilot M01` · `/autopilot M01/O01` · `/autopilot T001` | Runs implement → verify → rework per task, every ready task in parallel, each step in a fresh subagent; commits each finished task; with `all`, milestone after milestone with a plan check before and a milestone check after each; stops when you're needed | Judge code, skip a verification, resolve a blocker on its own, run a third rework round |
| **Status** (Sveta) | `/plan-status` | Read-only: where the plan stands, what's next, what waits for you | Change anything |
| **QA** (Sveta, with you) | `/qa M02` · `/qa all` | Walks you through your tour, one sitting per milestone (or one objective when you ask), records your result, sets `DONE` or sends findings back, commits the result | Decide a result for you |
| **You** | — | Answer discovery, approve plans, provide prerequisites, manual QA, client approval | — |

Prompts: `.claude/commands/`. Subagents: `.claude/agents/`. Shared know-how: `.claude/skills/` (discovery questions, project foundation, prerequisites, the proof ladder, UI verification, verification orchestration, QA testing, design quality, parallel runs, the crew).

| Agent | Recommended model · effort | Mode |
|-------|----------------------------|------|
| A0, A1, A2 · Adopter and planners | strongest model · extra high | Default (not Plan mode: they must write discovery and plan files) |
| Orchestrators: E · Autopilot and the `/verify-*` sessions. They launch and coordinate the subagents and never do their work | strongest model (Fable today) · high | Auto |
| Subagents: `implementer`, `reworker`, `task-verifier`, `objective-verifier`, `milestone-verifier`, `qa-tester` | Opus (5.5 today) · medium, set by `model:` and `effort:` in their definitions | Auto |

**Subagents run on Opus at medium effort unless something says otherwise.** The orchestrator gives a single launch a stronger model or a higher effort only when you ask for it, when the task file names one, or when the task is clearly harder than the rest of its milestone: a recovery or concurrency flow, an integration nobody has run before, or a rework that medium effort did not fix. Risk alone is not the reason: in a milestone about money or legal rules every task is risky, and the verifier is the control for that. Its report lists every launch it raised and why. `/implement` and `/rework` run by hand use the session's own model.

## 2. Process modes: light and full

Every milestone runs in one of two modes, written in its `MILESTONE.md` as `**Mode:** light` or `**Mode:** full` (missing means full). `/plan-project` proposes a default for the project in `PLAN.md`; `/plan-milestone` can change it per milestone.

| | **Light** (★ websites, landing pages, funnels, content sites, command-line tools, scripts, small tools) | **Full** (★ web apps, SaaS, mobile apps, stores with accounts or payments, anything with a real data model) |
|---|---|---|
| Structure | Milestone → tasks. Task files sit in the milestone folder | Milestone → objectives → tasks |
| Task file | **Goal · Build · Done when** (3–8 checks) **· Needs · Notes** | Full spec: Context, Journey, Scope, 10 Decisions, ACs, interaction checklist, DoD, steps |
| Statuses | `TODO` → `REVIEW` → `DONE`, plus `BLOCKED` | `TODO` → `REVIEW` → `QA` (the milestone check, or its own verifier, passed) or `REWORK` → `DONE`, plus `BLOCKED` |
| Independent verification | **The same in both modes:** every task passes the checks and its implementer's self-check; tasks marked **Verify: yes** get their own verifier when built; every milestone gets the milestone verifier, then the QA agent, and both again after their findings are fixed (§ 3, **Who verifies what**) | The same |
| Failed check | `## Findings (round n)` is appended; the file stays `REVIEW` until reworked and re-verified | File renamed to `REWORK` |
| QA agent | Once per milestone with user flows, after the milestone verifier | The same |
| Manual QA | Your tour once per milestone (`/qa M02`), plus the phone QA list in the launch task | Your tour once per milestone (`/qa M02`); `/qa M02/O01` for one objective when you want it |
| Locking | Editable until its launch task starts; you can change a task by asking | Locked on approval, append-only; `unlock M02` to edit |

Why light exists: on the first project that used this system, the full process on a website (14 tasks, about 20 verifier agents, three verification levels) found two Minor issues. The cheap automated checks (`checks`, `ui-check`) found the real bugs. Full mode pays off when tasks share data and flows; on a website, it mostly costs time.

Rules that hold in **both** modes: prerequisites up front, the `parallel-runs` skill whenever more than one agent works in the checkout (`/autopilot` runs ready tasks in parallel), the Definition of Done, scope discipline, and the reporting format.

## 3. Work order

**From idea to build (both modes)**

```
/plan-project   1. intake: you describe the project, we talk it through → the brief, confirmed by you
                2. shape: what kind of thing it is, and what it starts from (★ one of our templates or none; you decide)
                3. round 1 (~30 Q) · 4. round 2 (~15 Q): 4 options, one ★ each
                5. one plan: foundation · PRD · Tech · DB · mode · all milestones · prerequisites
                6. you: "approved" → commit "Plan approved"
                7. setup: the starter project in the approved layout + the project's own rules (a check, no approval)
                8. prepare: every account, key, MCP access and sandbox, for every milestone, provided and checked
                9. you choose: plan every milestone now (/plan-milestone all → /autopilot all)
                              or one at a time (/plan-milestone M01 → /autopilot M01 → …)
```

**Full mode**

```
/plan-milestone M01    objectives + tasks, questions per objective (★ + accept) → you: "approved" → 🔵 locked
   │  every prerequisite it needs is already ticked (Prepare)
   ▼ /autopilot M01: ready tasks in parallel
per task               implement → checks + self-check → commit (.REVIEW.md)
                       Verify: yes → /verify-task → .QA.md, or .REWORK.md → rework → verify again
   ▼ when every task is built
milestone check        /verify-milestone: the milestone verifier (every task without its own verifier, the
                       end-to-end flows) → the QA agent (real usage, trying to break it)
                       findings → rework in the same run → both again on what changed
                       passed → tasks .QA.md, milestone 🟣 Verified
   ▼
/qa M01 (you)          your tour of the core flows → tasks .DONE.md → client approval → 🟢 Done
```

**Light mode**

```
/plan-milestone M02    plain tasks + one round of questions for the milestone → you: "approved"
   │  every prerequisite it needs is already ticked (Prepare)
   ▼
/autopilot M02         per task: implement → (Verify: yes → verify → rework ≤ 2) → commit; ready tasks in parallel
  or /implement M02    every task in order, one subagent each, no verification, no commits
   ▼ when every task is built and committed
milestone check        /verify-milestone (autopilot runs it): the milestone verifier on every task without its
                       own verifier and the end-to-end flows, locally; then the QA agent
   ▼
launch task            go live; its Done when holds the phone QA list → /qa M02 → every task DONE
```

- After two failed rework rounds, the rework agent stops and escalates to you.
- **Autopilot** needs a clean working tree and runs on the working branch (**Project-specific notes** → Git: <`main`> until the first public release, then <`stage`>). It starts every task whose dependencies are done, in parallel: each in its own copy of the project when the project has a Worktree setup, otherwise in two alternating phases in the shared checkout (**Running agents in parallel** below). In both modes it commits `T001: <title>` when a task is built and its checks pass (a Verify: yes task once its verifier passed too), and treats a committed task as a satisfied dependency. When every task of a milestone is built, it runs the milestone check itself (`/verify-milestone`: the milestone verifier, then the QA agent) and reworks their findings in the same run. A blocker (credentials, a browser approval, a dashboard step, a decision) or a third rework round takes that task and the tasks that depend on it out of the run; the rest continues. It ends with your tour.
- **Batch implement** (`/implement M02`) builds every task of the milestone in order, each in a fresh `implementer` subagent, treats `REVIEW` dependencies as satisfied for that run, verifies nothing and commits nothing. Use it when you want to review the whole milestone yourself afterwards.
- **Who verifies what.** Every task passes the project's checks and its implementer's self-check with evidence before it's committed: that's the gate for every task. Independent verifiers cost time, so they go where they pay off:
  - **A task's own verifier (Verify: yes),** right after it's built, when a silent failure there costs money, data, access or security (payments, sign-in and permissions, migrations, anything that deletes, outside services, legal or tax rules), or when **three or more later tasks build on it** (a schema task, a shared component): a mistake there spreads.
  - **The milestone check,** when every task is built: the milestone verifier checks every task that had no verifier of its own and the milestone's end-to-end flows; then the QA agent uses it like real people and tries to break it. Their findings go back to the tasks as rework, and both run again on what changed.
  - **Objectives** are verified only when you ask (`/verify-objective`). A passed task is verified again only when you ask (`/verify-task <ID>`).
  - **The risk, and how it's held:** a task without its own verifier could be wrong in a way the checks don't catch, and others could build on it before the milestone check. That's why tasks others build on get Verify: yes, every task's criteria still have to pass its implementer's self-check with evidence, and the milestone check comes before any of it reaches you.
- **Manual QA is your tour, once per milestone** (`/qa M01`): the core flows only a person can judge, after the QA agent has hammered the rest.
- **Notes from the build.** What an implementer or a verifier notices outside its task is neither fixed nor lost. `/autopilot` writes it into the milestone's `NOTES.md`, one row per note, and proposes for each: **Fix now**, **Your decision**, **Later** or **No action**. You confirm or change the sorting in the milestone's `/qa` sitting. A confirmed Fix now becomes an appended task (`/plan-milestone <M>`). The run never waits for the sorting, and a milestone isn't 🟢 Done while a confirmed Fix now has no `DONE` task.
- `/verify-milestone` can run at any time. It reports what works, what doesn't, and what isn't according to plan.
- **The whole project in one run** (`/autopilot all`, after `/plan-milestone all`): independent milestones at the same time, dependent ones after the milestones they use (**Milestones in parallel** below). Before each one, autopilot checks its tasks against what the earlier milestones really built (small differences go into `MILESTONE.md` § Plan check, anything that changes scope stops the run); after each one, the milestone check. Your manual QA is collected for the end, or after each milestone when `PLAN.md` says `**QA:** after each milestone`.

### Prerequisites before the first task

Every account, credential, CLI or MCP login, dashboard or DNS step, content input, test resource and blocking decision the project needs is known once the milestones are drafted. `/plan-project` collects them in **`docs/plan/PREREQUISITES.md`**, the pre-build checklist (`prerequisites` skill): one item per thing you do in one sitting, grouped by the milestone that first needs it, each with who provides it, whose account it is and who pays, the plan or cost, the sign-up steps (verified on the web), where the value goes, a command the agent can run to confirm it works, and the tasks that need it. Items with a waiting time (domain verification, payment-provider KYC, app review, certificates) are listed under **Start now** at the top, so they are started on the day the plan is approved. `/plan-milestone` adds what its tasks need and lists the milestone's item IDs under **## Prerequisites (before the first task)** in `MILESTONE.md`.

**Everything before building starts**, as when a client hands a project to an agency: `/plan-project`'s Prepare step walks you through every item of every milestone and checks each one. Building starts when all are ticked, unless you decide to start without an item that only a later milestone needs (it's marked "Started without" and checked again before that milestone).

- **Ticks live in `PREREQUISITES.md` only.** An item counts as provided when it is ticked there. A milestone planned before the checklist existed keeps checkboxes in its own section, and those ticks count.
- An agent ticks an item only when you confirm it or its **Agent checks it with** command passes, and never writes a secret value into the file.
- You provide a milestone's items **before** `/implement` or `/autopilot` starts it; an agent whose task needs an unticked item stops before writing code and tells you. No task should block mid-run on a secret, a browser login or a dashboard step.

### Running agents in parallel

`/autopilot` always runs in parallel: every task whose dependencies are done is started, up to the **parallel limit**. How the agents are kept apart depends on the project (`parallel-runs` skill):

- **Separate copies**, when the Project-specific notes have a **Worktree setup**. Every task is built in its own copy of the project: a git worktree at `.claude/worktrees/<task ID>/` on the branch `task/<task ID>`, created from the working branch. The task is checked and verified in its copy the moment it is built. A task that passed **lands**: its copy is brought up to date with the working branch, checked again if code came in, and added to the working branch as one commit; then the copy and its branch are removed. Tasks land one at a time, so the working branch only ever holds verified work and no task is built on unverified code. A blocked or escalated task keeps its copy and its branch, and `git worktree list` shows what is in flight. Parallel limit: the project's agent limit (`.loxper/manifest.json` → `agents`, chosen when the project was set up; change it with `npx create-loxper update --agents <n>`), 10 by default.
- **Shared checkout**, when there is no Worktree setup. All agents work in the one tree, in alternating phases: implementers and reworkers build together, then the shared checks run once on the quiet tree and the verifiers run together. Two tasks stay out of the same phase when they may edit the same file, and each task is committed from the files its reports list. Parallel limit: at most 4 implementers and reworkers, or the agent limit if it is lower.

In both, only one task at a time changes the database schema, tests that use an outside system stay out of the checks (below), and the Project-specific notes can set another parallel limit. By hand and in batch `/implement`, one task at a time stays the default unless you ask for more.

**One orchestrator.** `/autopilot` runs in the main session and launches every implementer, verifier and reworker itself. There is no agent per objective or per milestone in between: objectives don't order the build, and a layer in the middle would only pass summaries up and briefs down.

**Speed is decided in the plan.** Milestones, objectives and task numbers are how people read the plan; the build follows only the tasks' dependencies. A task starts when its own dependencies are done, also while an earlier objective is still being built. So `/plan-milestone` writes a dependency only for something the task uses and names it (`T021 (the order's closed state)`), points at tasks and not at whole objectives, puts the schema changes several tasks need into one early task, and draws the **build order** in `MILESTONE.md` as a graph: a box per task, an arrow for everything one task uses from another, grouped into the waves that run together. `/autopilot` works the build order out again from the task files at the start of a run, and ends its report with the run's shape (build phases, most agents at once, what waited only because of a shared file or a schema change), so the next milestone can be planned tighter.

**More agents cost more, not proportionally faster.** Every agent in flight uses your Claude usage as a full session does, and a milestone is only as wide as its widest wave: agents beyond that wait. `/autopilot` reports after each run whether the agent limit mattered, so it can be lowered where it only cost usage.

**What limits the number of agents:** the machine (every task in flight runs the type check, the tests and a build of its own), whatever all copies share (one local database, one test account, an outside test system), the landing step (one task at a time) and the account's usage limit. In a shared checkout also the build lock: builds, servers and the UI check take turns. Raise the parallel limit only after a run showed that agents weren't waiting on each other or on the machine.

**Tests that use an outside system.** A test that talks to a system every agent shares and nobody can reset (a payment or tax test system, an email provider, any third-party API) is not part of "all checks pass". It runs only behind a switch named in `docs/constitution/Tech.md` § Checks, one run at a time under the `outside-system` lock, and only where a task's criteria need it: once by the implementer for its self-check and once by the verifier for evidence. Planners say which tasks need one.

**Milestones in parallel.** `PLAN.md` names the milestones that don't depend on each other. `/autopilot all` builds them at the same time in one run, with one orchestrator and one pool of tasks: each task in its own copy on its own temporary branch, every finished task landing on the working branch one at a time, and nothing landing while a milestone check runs. A milestone that uses another one's work starts after that one's milestone check. Never several sessions or branches for this: one orchestrator knows what is finished, and every run starts with a tag (`loxper/run-…`) to go back to.

## 4. Plan structure and naming

```
docs/plan/
├── PLAN.md                                   Status, default mode, milestone list, PRD coverage
├── PREREQUISITES.md                          Pre-build checklist: accounts, keys, logins, setup steps, content
├── M01_foundation/                           full mode
│   ├── MILESTONE.md
│   ├── NOTES.md                              Notes from the build: written by /autopilot, sorted in /qa
│   ├── VERIFICATION.md                       Written by /verify-milestone
│   └── O01_tooling-and-checks/
│       ├── OBJECTIVE.md
│       ├── VERIFICATION.md                   Written by /verify-objective
│       ├── T001_quality-checks.DONE.md
│       └── T002_ui-check-tooling.QA.md
└── M02_lead-magnet/                          light mode
    ├── MILESTONE.md
    ├── VERIFICATION.md
    ├── T015_lead-magnet-page.REVIEW.md
    └── T016_form-saves-lead.TODO.md
```

| Level | What it is | ID | Name on disk |
|-------|------------|----|--------------|
| Milestone | Big, independent, functional unit the client would sign off on as a whole | `M` + 2 digits | `M02_catalog/` + `MILESTONE.md` |
| Objective (full mode) | Independent piece of a milestone, built and tested on its own | `O` + 2 digits within its milestone, written `M02/O01` | `O01_product-listing/` + `OBJECTIVE.md` |
| Task | Smallest unit that moves the project forward; one clear result | `T` + 3 digits, unique across the project | `T014_filter-by-category.TODO.md` |

- Slugs are short kebab-case and describe the result. IDs never change and are never reused.
- **Refer to tasks by ID** (`T014`), never by file link: the filename changes with the status. Find one with `docs/plan/**/T014_*`.
- A dependency names something a task uses from another task: `T012 (the product table)`. It points at an objective (`M02/O01`) or a milestone (`M01`) only when the task uses the result of every task in it. Objectives and task numbers don't order the build (§ 3, **Running agents in parallel**).
- **No dates, deadlines, estimates or owners** in the plan. Those are for people and live in the PM tool.

**Statuses**

| Level | Statuses | Set by |
|-------|----------|--------|
| Plan (`PLAN.md`) | 🟡 Draft → 🔵 Approved | A1; you type `approved` |
| Milestone | 🟡 Draft → 🔵 Approved (locked in full mode) → 🟣 Verified → 🟢 Done | A2 on your `approved` · `/verify-milestone` · you |
| Objective | ⚪ Planned (→ 🟣 Verified / 🔴 Needs work only when you run `/verify-objective`) | A2 · `/verify-objective` |
| Task (file suffix) | See **Process modes** | The agent or person who did the step |

**Locked milestones (full mode):** once 🔵 Approved, a milestone's tasks, criteria and decisions are never edited, only appended (new tasks, new AC IDs). Only your `unlock M02` returns it to 🟡 Draft. Light milestones stay editable until their launch task starts.

## 5. Acceptance criteria rules

Planners write criteria (full: `AC1…`; light: the **Done when** checks) by these rules; verifiers fail anything that can't be checked against them.

- **One observable behavior** per criterion, in the present tense: what a user sees or what a command or query shows.
- **Behavior, not structure:** no file, component or function names (those belong in Decisions or Notes).
- **Independently failable:** no "and" joining two behaviors; split them.
- **Negative sibling:** for every "can", ask what the matching "cannot" is (invalid input, no permission, out of stock).
- **States covered** for UI: loading, empty, error, success, long content.
- **Verifiable** by a command, a query, a test, the project's proof tool for that interface (`proof-ladder` skill; the UI check for web pages), or exact manual steps. "Works as expected" or "Like in Figma" alone are not criteria.
- **IDs are permanent** (full mode): `AC1, AC2…` are never renumbered. After approval, new criteria get new IDs.

## 6. Task sizing

- A task is about **15–60 minutes of agent work**: one implementation session and one verification session.
- Split when a task needs more than ~8 criteria, touches unrelated pages or flows, or mixes a risky change (schema, payments, auth) with a lot of UI.
- Split into **vertical slices** a user can see (create → list → edit), not by technology. A separate data/schema task comes first when several slices need schema changes: two schema changes are never built at the same time, so one early schema task lets the slices run in parallel.
- Not too granular: a one-line change belongs inside a neighboring task.
- Name a task after its result in plain words: "The form saves the lead in the mailing list", not "Form backend".

## 7. Definition of Done (every task)

A task is `DONE` only when all of these hold, plus its objective's DoD (full mode) and its own items:

- Every criterion is PASS with evidence, or manual and confirmed in manual QA. Each criterion a test can prove has a test named after it, written from the criterion before the code.
- The docs say what the code does: a change to features, stack, structure, data or a shared contract is written into PRD, Tech, DB or the project rules in the same task (checked again at the milestone check).
- All checks in [docs/constitution/Tech.md § Checks](docs/constitution/Tech.md#checks) pass.
- **What a user sees or uses** is proven at the highest rung [docs/constitution/Tech.md § How changes are proven](docs/constitution/Tech.md#how-changes-are-proven) gives for it (`proof-ladder` skill): for web pages, the UI check passes at the core breakpoint set with no Blocker/Major findings. The interaction checklist (full) or the Done-when list (light) is walked through, and UI follows the `design-quality` rules.
- Only in-scope changes, following the coding conventions in [docs/constitution/Tech.md](docs/constitution/Tech.md#3-coding-conventions) and the task's Decisions or Notes.
- The docs are updated if the task changed the stack, structure or schema.
- The task file contains the implementation report, the verification (where one ran), and the QA result.
- Committed as `T014: <task title>` (under `/autopilot`, that commit lands before your manual QA, and the QA result follows as a docs-only commit: `M02: QA result`).

## 8. Agents do the work

- **Setup is the agent's job.** Installs, configuration, wiring, migrations and env variables are done by the agent. You're only asked for credentials and decisions, never to run a command.
- **Check versions before writing any.** Before adding a dependency or writing a version, setup command or API key format into code or docs, check the official docs or package registry. Note it in `docs/constitution/Tech.md` as `<!-- verified: <URL>, <date> -->`. Trust the search over memory.

## 9. What agents must not change

- **Acceptance criteria, decisions and scope** of planned tasks; anything in a 🔵 locked milestone except by appending.
- **docs/constitution/PRD.md**, unless you confirm the change (approving `/plan-project` counts).
- `TBD` items in any doc. Don't fill them with assumptions; ask.
- Code outside the current task's scope.
- Another agent's section of a task file. Append your own instead.
- `.env` files, secrets, credentials.
- Git history: no commits, pushes, rebases or resets unless you ask. Approving a plan (`/plan-project`, `/plan-milestone`) and running `/autopilot` or `/qa` is asking them to commit on the current branch; nothing ever pushes unless a task file or the Project-specific notes explicitly allow that specific push.

## 10. How agents report

- **Task file:** each agent appends its own section: `## Implementation report` (B) → `## Review findings` / `## Findings` (light) / `## Manual QA` / `## Regression findings` / `## Verification` (task verifier) → `## Objective findings` / `## Milestone findings` / `## QA findings` (orchestrator) → `## Rework report` (D; `## Landing rework report` when it only fits two verified tasks together, not counted as a round) → `## QA result` / `## Manual QA findings` (you, through `/qa`).
- **Verification reports:** `VERIFICATION.md` in the objective or milestone folder, newest round first: what works, what doesn't, what isn't according to plan.
- **Docs:** a stack, structure or architecture change → update [docs/constitution/Tech.md](docs/constitution/Tech.md) and its decisions log. A schema change → regenerate the generated types (if the stack has them) and update [docs/constitution/DB.md](docs/constitution/DB.md) in the same change as the migration.
- **Chat:** end every run with what was done, the checks and their results, the new file names or statuses, and the next command to run.

## 11. When agents ask you first

- Any product decision the task doesn't answer.
- An architectural conflict with the docs or the task.
- Any change to scope, criteria, the PRD, a `TBD` item, or a locked milestone.
- A new external service, or credentials.
- Anything destructive or hard to undo: deleting data or files, migrations on shared databases, git history.
- A dependency that isn't done yet.
- A third rework round.

## Project-specific notes

These adapt the workflow to this repo. Where a command, an agent file or a section above says something different, these notes win. Every spec-driven command applies them, including the ones that don't read this file by themselves (`/verify-task`, `/verify-objective`, `/verify-milestone`, `/qa`, `/plan-status`); `CLAUDE.md` tells them to.

Fill in what you know now and let `/plan-project` and the M01 Foundation tasks complete the rest. Delete a line that doesn't apply; never leave a placeholder that looks like a decision.

**Rules and placement**

- Every agent follows `.claude/rules/` and loads the project skills a task needs; a subagent without the Skill tool reads the skill's `SKILL.md` file instead. A verifier fails code that breaks a rule. The project's own rules in `.claude/rules/project/` (written from the approved plan: structure, surfaces, and without a template the stack's rules) win over the general and template rules where they differ.
- Package manager or build tool: <for example pnpm, cargo, uv>. Env vars are read only through <the one module that reads them>. Agents never edit `.env`, `.env.local` or any other env file (§ 9): a new name goes into the env example file and into the milestone's prerequisites, and you add the value.
- Product copy language: <English>. Code, docs, task files and commits are English.
- Design reference: <the design tokens file and the existing components>. They win over the general rules of the `design-quality` skill.

**Running the app and the checks**

- Run the app: <command and port, for example `pnpm dev` on 3000>, started in the background. App for verification: <for example `pnpm start` on the build the checks made, port 3000>, or "none" for a project without a running app. If that port is taken by a server the run did not start, stop and ask; never kill it.
- **"All checks pass" means:** <the one command that runs them all, for example `pnpm checks`: type check, lint, tests and build, in that order> (the Checks table in [docs/constitution/Tech.md § 5](docs/constitution/Tech.md#5-how-to-run-and-deploy)).
- **Proof tools:** <the rung-2 commands from Tech.md § How changes are proven, for example `pnpm ui-check`>. If screens are behind sign-in, say here how the saved login is made and passed (for the UI check: `--storage-state`).
- Verification runs against local data only. Never point a check at staging or production.

**Parallel work** (`/plan-project` fills this in at setup, so every milestone runs each task in its own copy; until then `/autopilot` uses the shared checkout)

- **Worktree setup**, run inside a new copy: <install command; link the env files from the main checkout without reading them; any code generation the type check needs>.
- **Parallel limit:** the agent limit in `.loxper/manifest.json` (`npx create-loxper update --agents <n>` changes it); a lower number here wins, for example while the machine is shared.
- **Ports:** the main checkout keeps <3000>. Slot `n` runs its app on <3000 + n>.
- **What every copy shares:** <the local database, test users, sandbox accounts>.

**Database**

- Migrations are written and applied locally first. Agents never push migrations to a shared database; a migration on a shared database needs your approval first.
- A schema change is finished only when the same task has applied the migration locally, regenerated the generated types, and updated `docs/constitution/DB.md`.

**Git**

- **The working branch: <`main`>.** Every project starts locally on one branch. Until the product's first public release, everything happens on <`main`>: the plan, the starter project, and every finished task as its own commit. That's the saved progress, and `/autopilot` records each run's start revision as the point to go back to.
- **After the first public release** (change this line when it happens; the release task says so. The website template works this way from setup on, with the branch named `staging`): <`main`> is what's live, and work continues on <`stage`>, which deploys to the staging environment. A release is a merge of <`stage`> into <`main`>, done by you. An internal tool or anything without a public release stays on <`main`>.
- **No branch without a reason:** none per milestone or per feature. The `task/<ID>` branches of separate copies are temporary and gone when the task lands. A branch for a risky experiment only when you ask for one.
- **Environments aren't branches.** A staging environment (its own database, a preview deploy) can exist before the release, to show the work; a <`stage`> branch only makes sense once a live <`main`> needs protecting.
- **Merging and pushing are yours.** No agent merges or pushes, unless a line here allows one exact push (the website template: `git push origin staging`, for a verified milestone, once you've approved it as a standing rule).
- **The plan is committed on approval.** `/plan-project` and `/plan-milestone` commit what they wrote when you approve it, so `/autopilot` starts from a clean tree.
- Commit messages: `T014: <task title>` for a task, `M01: QA result` for a tour, `M01: build notes`, `Plan approved` and the other planning commits as the commands name them.

**Commands and pack updates**

- The pack's files (`.claude/commands/{plan-project,plan-milestone,implement,autopilot,verify-task,verify-objective,verify-milestone,rework,qa,plan-status}.md`, the six agents and ten skills listed in § 1, and `.claude/tooling/`) come from the Loxper pack. Project adaptations belong in this section, in `.claude/rules/project/` and in `docs/constitution/Tech.md`, not in those files, so a new pack version can replace them. `update` never touches `.claude/rules/project/`.
