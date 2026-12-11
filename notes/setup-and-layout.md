# Notes: project layout, setup timing and the template's limits

Working notes (2026-12-11), from a discussion with the owner. Not shipped (`notes/` isn't in `package.json` → `files`). Related: `notes/no-template-projects.md` (the `/plan-project` shape), `notes/design.md`.

## Agreed with the owner

- **No default layout.** One app with areas, several apps in one repository, or anything else: the planner recommends from the project's needs, never from habit. A ★ quotes the discovery answers it rests on; "it's already scaffolded" is never a reason. The owner sees the options by their consequences (releases, cost, what breaks what) in the foundation document.
- **Three separate decisions:** the surfaces (website, user dashboard, organizer dashboard, admin…), the address of each (path, subdomain, app store), and the code layout. A subdomain doesn't require a separate app.
- **Three layers of rules:** core (any project) → template (the stack's know-how, written so it works in any layout) → **project layer** (`.claude/rules/project/` + Tech.md § 2, written by planning after the foundation is approved; project-owned, never touched by `update`, wins on conflict).
- **What stays fixed with the web template:** the stack (Next.js + Supabase, shadcn/ui, Tailwind, Zod, pnpm); the Next.js code rules (components broken down and readable, organized by feature); Supabase best practices; **the Supabase MCP (a must)**; the newest, version-matched Next.js docs. Everything about structure is flexible.
- Several apps are fine: each app is a small project following the general rules, with shared folders (UI, data, config) beside them.

## Found in the packs (2026-12-11)

- Template rules hard-code the single-app layout: about 180 `src/…` mentions in rules and skills; `frontend.md` (`src/**/*.tsx`) and `server.md` (`src/server/**`…) are path-scoped, so in `apps/<app>/src/…` they silently stop loading. Fix: patterns like `**/src/features/**/server/**`; layout variants as skill references (`single-app.md`, `workspace.md`).
- `/plan-project` step 0: "code that exists in the repo counts as decided", so the starter app the CLI builds today makes the single-app layout look decided.
- **No Supabase MCP configuration anywhere.** Only `security-auditor.md` mentions "Supabase advisors MCP/CLI when available".
- Next.js docs: bundled docs in `node_modules/next/dist/docs/` (exist only after install) and an optional next-devtools MCP (`nextjs-docs` skill names the server `user-next-devtools`; check that name).
- `project-setup` skill says `create next-app@latest` and "do not pin stale deps", against the decision **exact versions, never `@latest`**.

## The order (agreed and built 2026-12-11, not committed yet)

1. **Install** (CLI): workflow, rules, skills, MCP configuration, language. No app. Commit "Add Specpilot".
2. **Understand** (`/plan-project`): intake → shape or template fit check → round 1 → round 2.
3. **Decide:** `docs/discovery/foundation.md` → owner approves.
4. **Plan:** PRD, Tech, DB, the milestone map (all milestones, no tasks), prerequisites → owner approves. Commit "Plan approved".
5. **Set up**, right after that approval (needs no credentials): Specpilot's own tested setup builds the starter in the approved layout (pinned `create-next-app` + Specpilot's overlay: one plain page per surface, nothing to delete), writes the project layer, runs the checks. Commit "Starter app": the clean baseline. Not a milestone: no tasks, no QA. Without a template: the technology's own starter command, the rest in M01.
6. **Prepare** (owner): M01's prerequisites, first the Supabase account, dev project and MCP sign-in; Start-now items (KYC, DNS) started the same day.
7. **M01 Foundation**, then each milestone: `/plan-milestone` (tasks just in time) → `/autopilot` → verify → QA.

### Owner's answers (2026-12-11)

- The order is right. Setup is a **check**, not a milestone. Build on the official `create-next-app`, not our own copy.
- **Every credential before any building**, like a real client handing a project to an agency: accounts, API keys, MCP access, sandboxes (e.g. Resend), local Supabase. Nothing is mocked that the owner could simply provide.
- **Detailed planning: ask the owner.** Milestone by milestone, or every milestone in detail right after the plan, then one autopilot run over the whole project (the owner would do that for small projects). This moves "Autopilot for the whole project" (`no-template-projects.md` → Later) into scope.
- **A visual plan:** a page (HTML and CSS) presenting the technologies, every milestone, how the work runs, and the database (at least the core tables).
- **One approval for the whole plan.** The foundation choices (hosting, layout, providers) are ★ questions in the rounds; the owner reviews foundation, PRD, Tech, DB, milestones and prerequisites together.
- **Versions: D**, exact pins refreshed automatically. A weekly GitHub job checks the newest versions and vendor-skill commits, runs `pnpm test` and `pnpm test:e2e`, and opens a pull request when they pass; the owner merges and publishes. Size: one script and one workflow beside `e2e.yml`. A new major that fails the tests opens an issue instead of a PR. Needs the repo setting "Allow GitHub Actions to create pull requests" (owner). The `project-setup` skill's `@latest` goes.
- **Visual plan = a viewer page** next to plan-view ("Plan overview"), rendering the Markdown; the Markdown stays the single source. Technology icons as SVG (a bundled set, e.g. from Simple Icons, CC0, with a fallback icon per category: database, hosting, email, payments…), matched by name from Tech.md. Diagrams (where it runs, environments, core tables and their links, milestones and dependencies) drawn by the viewer from the docs: Mermaid in the Markdown (it renders on GitHub and in VS Code too), styled by the viewer. Agents don't hand-draw SVG files per project.

Open: run step 5 inside `/plan-project` at approval or as its own command (`/setup-project` exists in the template for refresh and repair); whether setup supports a workspace layout from the start or only after a real project needs it.

## Open: code review by a person (owner, 2026-12-11)

The research's most-cited gap: nobody reads the code itself. Some owners want to (the owner does, sometimes), some can't. Ideas, not decided: when a milestone's check has passed, prepare a code review in the Claude session (the files that changed per task, the riskiest changes first, what each does, with links), or an optional review agent per milestone that writes it. To design later.

## Built (2026-12-11, uncommitted)

- CLI: `create-specpilot setup` builds the template's starter app after approval; create installs the workflow, skills and the Next.js MCP only. Tests updated; `pnpm test` and `pnpm test:e2e` pass.
- Packs: the new `/plan-project`, `/plan-milestone all`, `/autopilot all`, the project layer (`.claude/rules/project/`), layout-neutral template rule paths, `project-setup/references/layouts.md` (one app with areas; several apps: a written recipe for M01, not code yet) and `mcp.md`.
- Plan overview page in plan-view; `scripts/refresh-pins.mjs` + `.github/workflows/refresh-pins.yml` (needs the repo setting, untested on GitHub).
- Not tested yet: the workflow text itself on a reference idea (CLAUDE.md → Test), the Plan overview offline and on narrow screens.

## What's left around planning (2026-12-11)

Before release 0.3.0:
1. **Stress test the planning text on a real idea** (web app with the template first): the intake stops at the right time, ★ reasons are honest, the foundation reads well to a non-technical owner, setup and prepare run, `/plan-milestone all` and `/autopilot all` behave. No automated test covers the workflow text.
2. **`/adopt-project` in the new flow:** intake and brief for what comes next, the foundation document, the project layer (`.claude/rules/project/`), the technology proposal when there's no template, and the safety the owner asked for (git with a tag to go back to, database backups) before any big change.
3. **Release mechanics:** merge `planning-flow`, version 0.3.0, the GitHub setting for the refresh job, publish (owner).

New, to decide:
- **Sharing the plan with a client:** the Plan overview runs locally; a client can't open it. A static export (one HTML file, or a hosted page) would let a client read and approve the plan.
- **The plan and the owner's PM tool:** Specpilot plans have no dates or estimates by design; an agency still quotes and schedules. An export of milestones and tasks to Asana or ClickUp (the owner's Miksadev planning conventions) could bridge it.
- **Language of the docs with the Serbian pack:** the owner's description is kept word for word (Serbian), the brief and docs are English; say so in the intake so the owner isn't surprised.

Already open elsewhere: design in the workflow (`notes/design.md`), code review by a person (above), several apps as code instead of a recipe, technology skills and MCP servers for projects without a template.

## After 0.3.0 (owner, 2026-12-11)

- **Adoption is untested.** `/adopt-project` was not run on a real codebase and isn't aligned with the new planning flow (intake, foundation, project layer, technology confirmed from the code). How Specpilot restructures an existing project into its own shape (features named, folder structure by feature, rules and skills, checks) is a topic of its own. Until then the README marks it early. Before any adoption: git with a tag to go back to, and database backups.
- **Projects without a template are early.** Planning works the same; setting up the chosen technology is agent work without tested code. Stress test on a small CLI and a Python tool.
- **Design in the workflow:** a separate session (`notes/design.md`).
- **The CLI's own text** is English only; the agents can talk Serbian (`lang-sr`).
- **The first real test** is a small web app with the template: create → `/plan-project` → approve → setup → prepare → `/plan-milestone all` → `/autopilot all` → `/qa all`. Watch especially: the intake's length, the ★ reasons, the Plan overview, the setup commit, the milestone check and the QA agent's findings.
