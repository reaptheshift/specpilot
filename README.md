> [!IMPORTANT]
> **Specpilot is called Loxper now, and lives in [reaptheshift/loxper](https://github.com/reaptheshift/loxper).** New projects start with `npx create-loxper@latest`, and `npx create-specpilot@latest` leads there too. To take a Specpilot project along, run `npx create-loxper@latest update` in it. Nothing new comes here.

<div align="center">

<img src="assets/campfire.svg" alt="Specpilot: the orchestrator, implementer, verifier, QA and reworker agents talking around a campfire" width="100%">

<br>

[![npm](https://img.shields.io/npm/v/create-specpilot?style=flat-square&color=d9a13a&label=create-specpilot)](https://www.npmjs.com/package/create-specpilot)
[![Tests](https://img.shields.io/github/actions/workflow/status/reaptheshift/specpilot/test.yml?branch=main&style=flat-square&label=tests)](https://github.com/reaptheshift/specpilot/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-34d399?style=flat-square)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A520.12-7dd3fc?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Built for Claude Code](https://img.shields.io/badge/built%20for-Claude%20Code-d97757?style=flat-square)](https://claude.com/claude-code)

**Spec-driven agentic development.** A team of Claude Code agents that talks your idea through with you, plans it, then builds, checks and tries to break it, milestone by milestone.

[Quick start](#quick-start) · [Spec-driven agentic development](#spec-driven-agentic-development) · [What you get](#what-you-get) · [How it works](#what-happens-next) · [Roadmap](#roadmap) · [Creator](#created-by)

</div>

---

One command sets up a project for the **Specpilot workflow**: a team of Claude Code agents that first understands your idea (a real conversation, then questions with a recommended answer), hands you **one plan** to approve, and only then builds. With the **Next.js + Supabase** template the stack is decided and the starter app is built after you approve the plan, in the layout it chose.

```
talk it through → one plan, approved → starter app → every key and account → tasks → build → check → QA agent → your tour
```

Each step runs as a separate agent with fresh context, so no agent judges its own work.

| Path | Status in 0.3 |
|---|---|
| **New web app with the Next.js + Supabase template** | Ready: the path this release is built and tested for |
| New project without a template (any language) | Early: planning works the same way; setting up the chosen technology is done by the agents and not yet stress-tested |
| Adding Specpilot to an existing project (`/adopt-project`) | Early: not yet aligned with the new planning flow or tested on a real codebase. Commit everything and back up your database first |

## Spec-driven agentic development

Most AI coding starts with a prompt and ends with code nobody fully planned. Specpilot turns that around.

**Spec-driven:** before any code, you and the agents write down what's true about the app: what it does (`PRD.md`), how it's built (`Tech.md`), what data it keeps (`DB.md`), and then milestones and tasks, each with clear "done when" criteria. That written spec is the source of truth. Code follows it, and a change starts in the spec.

**Agentic:** a team of Claude Code agents does the work, each with one job and a fresh context: a planner asks you the questions, an implementer builds one task, an independent verifier checks it with evidence, a reworker fixes only what was found. They run in parallel where the plan allows and stop when they need you: for a decision, a key or a login.

Together: you decide *what* gets built and approve each step; the agents do the building and prove it works. The result is an app you can explain, because every part of it traces back to something you agreed on.

## Quick start

```sh
npx create-specpilot@latest
# or
pnpm create specpilot
```

<p align="center">
  <img src="assets/demo.svg" alt="create-specpilot asks what you're building, sets up a Next.js + Supabase app with the Specpilot workflow, runs the checks and shows the prompt to paste into Claude Code" width="100%">
</p>

It asks, in this order:

1. **The language the agents talk to you in:** English, or Serbian (*srpski*: Latin script, ekavian, plain language; code and docs stay in English).
2. **Where the project goes:** a new folder's name, or leave it empty to use the folder you're in. An empty folder becomes a new project; a folder with files is an existing project ([below](#already-have-a-project)).
3. **Whether to start from a template** ([below](#with-or-without-a-template)), then the VS Code extensions.

With the Next.js + Supabase template it takes about a minute.

Specpilot only sets the project up; it never starts anything by itself. At the end it shows what to do next: open the project in VS Code, start Claude Code, and paste the prompt it prints (`/plan-project`, on a line of its own so it's easy to select), or start Claude Code with it from the terminal (`cd my-app && claude "/plan-project"`). Claude asks you about the project and talks it through with you, then asks two rounds of questions about what's still open: the product, its surfaces, the data, and outside services such as email, payments and webhooks. You approve one plan, and then it sets up the starter app and collects every key and account with you. It also lists, with a line each, the commands that come after: to plan (`/plan-milestone`, `/plan-status`), to build (`/autopilot` for a whole milestone, `/implement` for one task) and to check (`/verify-milestone`, `/qa`).

**You need:** Node.js 20.12+, [pnpm](https://pnpm.io/installation) (`corepack enable pnpm`, for the template), git (if it's missing, Specpilot offers to install it: winget on Windows, Homebrew on a Mac), [VS Code](https://code.visualstudio.com) and [Claude Code](https://claude.com/claude-code). Specpilot is made for working in VS Code with Claude Code: it installs the recommended VS Code extensions for you.

### With or without a template

| | What you get | Planning covers |
|---|---|---|
| **From a template** | A stack that's decided (today, Next.js + Supabase) with its rules, skills and checks. Its starter app is built once you approve the plan, in the layout the plan chose | The product, its surfaces, the data and outside services |
| **Without a template** | The Specpilot workflow on its own, for any language or framework: a CLI in Rust, a Python tool, a Django site… | The technology too: `/plan-project` chooses it with you, then sets up the project's own rules and checks |

Either way you get the same spec-driven workflow: milestones, objectives and tasks, built by agents and checked by independent verifiers.

### Where your project goes

Run the command in the folder where you keep your projects, and it creates `my-app/` there. Or make an empty folder first, open it, and leave the folder question empty: the project is built right in it. Either way it's a **standalone project with its own git repository** that you push to your own GitHub. You don't clone this repository, and your project doesn't stay linked to it: the workflow files are copied into the project. `.specpilot/manifest.json` records which version created it.

### Let your agent set it up

Paste this into Claude Code (or any coding agent):

```
Set up a new Specpilot project for me. Run `npx create-specpilot@latest --questions`,
ask me each question it lists, then run the command it gives with my answers.
```

The agent gets the same questions as JSON, asks you each one, and runs the installer without prompts:

```sh
npx create-specpilot@latest my-app --type web-app --stack nextjs-supabase --extensions all --yes
npx create-specpilot@latest . --language sr --no-template --yes             # in this folder, agents talk in Serbian
npx create-specpilot@latest my-tool --no-template --extensions all --yes    # without a template
```

All options: `npx create-specpilot@latest --help`.

### Update a project to a newer Specpilot

```sh
npx create-specpilot@latest update            # from inside the project
npx create-specpilot@latest update --dry-run  # only show what would change
```

It updates the workflow files (agents, commands, skills, rules, `AGENTS.md`, `CLAUDE.md`) that you haven't changed. A file you edited that the new version also changes is never overwritten: the new version goes to `.specpilot/incoming/` for you to merge. Your app code, your docs and your settings are never touched. Commit first, then review the result with `git diff`.

Always run it as `create-specpilot@latest`: `npx` can otherwise reuse an older copy it saved before. Specpilot tells you when a newer version is out, and `update` never takes a project back to an older one.

### Remove Specpilot from a project

```sh
npx create-specpilot@latest remove            # from inside the project
npx create-specpilot@latest remove --dry-run  # only show what would be removed
```

It deletes the workflow files Specpilot added that you haven't changed, and `.specpilot/`. It keeps your code, every file you edited, and what you and the agents wrote (the filled-in docs, `docs/plan/`, `docs/discovery/`). Commit first: `git checkout .` brings it all back.

### Already have a project?

> **Early in 0.3.** Adopting an existing project hasn't been aligned with the new planning flow or tested on a real codebase yet. Commit everything, tag the commit, and back up your database before you try it.

Any project, in any language. From inside its folder (a git repository with everything committed):

```sh
npx create-specpilot@latest .
```

It adds the workflow, keeps every file you have, changes no code and commits nothing, so `git status` shows exactly what it added. It doesn't try to work out your stack: that's `/adopt-project`'s job. By default it adds no template; for a Next.js app you can add the Next.js + Supabase template's rules and skills (`--type web-app`), never its starter code. If you wrote your own `AGENTS.md` or `CLAUDE.md`, Specpilot's version goes next to it as `AGENTS.specpilot.md` or `CLAUDE.specpilot.md` for you to merge.

Then run **`/adopt-project`** in Claude Code. It reads the code, writes the PRD, Tech and DB docs as the project is today, reports what's missing (checks, tests, structure) and where the code differs from the rules, and lets you choose: adopt as-is, align in a dedicated milestone, or align as you go. It never rewrites code by itself. After that, `/plan-project` plans what comes next.

Or let your agent do it:

```
Add Specpilot to this project. Run `npx create-specpilot@latest --questions` and follow its
"existingProject" steps.
```

## What you get

With the Next.js + Supabase template: the workflow, the rules and skills, and the Next.js MCP right away; once you approve the plan, a Next.js app that passes lint, typecheck, format and a production build, committed as the project's starting point. Claude Code loads all of this as soon as you open the project:

| | |
|---|---|
| **The stack, decided** | Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui, Supabase, Zod, at exact versions, and recorded as **Decided** in `docs/constitution/Tech.md` |
| **Starter code** | Supabase clients for the browser, the server and the session proxy (`src/lib/supabase/`, `src/proxy.ts`), Zod-checked env (`src/lib/env.ts`), the logger (`src/lib/logger.ts`), global styles in `src/styles/`, `.env.example` |
| **21 slash commands** | `/plan-project`, `/plan-milestone`, `/autopilot`, `/implement`, `/verify-task`, `/rework`, `/qa`, `/plan-status`, plus the single-feature flow: `/plan-feature`, `/review`, `/security-audit`, `/validate`, `/commit`, `/push`, `/deploy-staging` … |
| **12 agents** | planners, implementer, reworker, task / objective / milestone verifiers, reviewer, security auditor, tests, UI QA, git agent, orchestrator |
| **24 skills** | 18 Specpilot skills (discovery questions, project foundation, prerequisites, the proof ladder, design quality, UI verification, folder structure, validation, testing …) and 6 vendor skills pinned to exact versions: shadcn, Supabase, Postgres best practices, React best practices, web design guidelines, find-skills |
| **Coding rules** | always-on rules for code style, simplicity, folder structure, backend placement, env vars, frontend, server and tests |
| **Project docs** | `AGENTS.md` (the workflow rulebook), `CLAUDE.md` (the stack guidance), and PRD, Tech and DB templates that `/plan-project` fills in |
| **Guard rails** | force pushes and Supabase deploys are blocked; `git push` and PR merges always ask you first |
| **Tooling** | a UI check (Playwright + axe, screenshots across viewports) and plan-view: the **Plan overview** page (your plan drawn from the docs, with technology icons and diagrams) and a live 3D view of the agents building your milestone |
| **MCP** | the Next.js MCP (version-matched docs, the running app's errors) from the start; the Supabase MCP, scoped to your staging project and read-only, once you provide it |
| **VS Code** | Claude Code for VS Code, Prettier, Tailwind IntelliSense, Material Icon Theme and 7 more extensions installed, format on save |

## What happens next

```
/plan-project <your idea> ── intake ── fit check ── round 1 ── round 2
   ── one plan: foundation · PRD · Tech · DB · milestones · prerequisites ── "approved"
   ── setup: the starter app + the project's rules ── prepare: every key and account, checked
     ├─ one at a time: /plan-milestone M01 ── /autopilot M01 ── /verify-milestone ── /qa ── 🟢 ── M02 …
     └─ all at once:   /plan-milestone all ── /autopilot all ── /qa ── 🟢
```

| Command | What it does |
|---------|--------------|
| `/adopt-project` | For an app that existed before Specpilot: scans it, writes the docs as it is today, reports the gaps, lets you choose how far to align |
| `/plan-project <description>` | A conversation about your idea, then two rounds of questions (four options each, one recommended with its reason; answer a whole round in one line), then one plan to approve: the foundation, PRD, Tech, DB, milestones and prerequisites. Then it sets up the starter app and collects every prerequisite with you |
| `/plan-milestone M01` · `all` | Plans one milestone (or every one) into tasks with a build order, and asks the open questions |
| `/autopilot M01` · `all` | Per task: implement → verify → rework → commit, every ready task in parallel; with `all`, the whole project milestone by milestone; stops only when it needs you |
| `/implement T014` · `/verify-task T014` · `/rework T014` | One step by hand |
| `/verify-milestone M01` · `/qa M01` | The milestone checked as a whole, then manual QA in one sitting |
| `/plan-status` | Where the plan stands and the next command |

To see the plan and watch the agents build: `node .claude/tooling/plan-view/server.mjs`. Its **Plan overview** page draws your plan from the docs; the 3D view shows the build order and the agents at work.

Each project also includes the full guide in `docs/agents/specpilot/README.md`.

## The ideas it's built on

- **Spec-driven.** The PRD (what), Tech (how), DB (data) and the task file are the spec. Agents don't change them silently: conflicts stop and ask.
- **No agent judges its own work.** Implement, verify and rework are separate agents. Verifiers need evidence; reading code doesn't count.
- **Understand, decide, then build.** A conversation about your idea comes first, one plan is approved, and only then is the starter app built, in the layout that plan chose.
- **Prerequisites up front, all of them.** Every account, key, MCP access and login is provided and checked before building starts, so nothing is mocked and nothing blocks halfway.
- **Parallel where the plan allows.** Tasks run as soon as what they depend on is done, each verified the moment it's built.
- **Weight matches risk.** Light mode for simple sites, full mode for apps, where a silent failure costs money or data.

## Roadmap

- [x] Web app: Next.js + Supabase
- [x] `create-specpilot update`: take a newer workflow into a project, keeping your edits
- [ ] Mobile app
- [ ] Website
- [x] The plan as a page: the Plan overview in plan-view
- [x] The QA agent: real usage and trying to break each finished milestone
- [ ] Projects without a template, stress-tested (a CLI, a Python tool)
- [ ] Adopting an existing project in the new flow, with git and database backups first
- [ ] Design in the workflow: when to ask, design systems from Figma or HTML
- [ ] A prepared code review per milestone, for people who read the code
- [ ] Visual planner: plan milestones and tasks in a local web page instead of the terminal

## Developing Specpilot

```
packs/
  core/        the workflow every project gets (files/ is copied into the project as is)
  web-app/     the Next.js + Supabase pack: pack.json + files/
  mobile-app/  coming soon (pack.json only)
  website/     coming soon (pack.json only)
src/           the CLI (TypeScript, @clack/prompts)
  stacks/      one module per stack: the setup steps it runs
```

A pack is a folder with a `pack.json` (label, status, stacks, vendor skills, editor extensions, project-owned files) and a `files/` tree. A new project type is a new pack folder plus a stack module in `src/stacks/`. The menu shows it as soon as its status is `available`.

```sh
pnpm install
pnpm build
node dist/index.js ../some-test-app        # run the CLI from source
pnpm test                                  # quick tests (also run on GitHub for every push)
pnpm test:e2e                              # creates a real project, runs it and updates it (about a minute)
pnpm pack                                  # the tarball npm would publish
```

## Created by

<table>
  <tr>
    <td>
      <strong>Mihajlo Andjelkovic</strong> · Miksadev<br>
      I build web apps with agents, and Specpilot is the workflow I use for it: extracted from client projects and an app in production, and released free for everyone.<br><br>
      <a href="https://www.linkedin.com/in/mihajlo-andjelkovic/"><img src="https://img.shields.io/badge/LinkedIn-Mihajlo%20Andjelkovic-0a66c2?style=flat-square&logo=linkedin&logoColor=white" alt="LinkedIn"></a>
      <a href="mailto:office@miksa.dev"><img src="https://img.shields.io/badge/Email-office%40miksa.dev-a78bfa?style=flat-square&logo=maildotru&logoColor=white" alt="Email"></a>
      <a href="https://github.com/reaptheshift"><img src="https://img.shields.io/badge/GitHub-reaptheshift-24292f?style=flat-square&logo=github&logoColor=white" alt="GitHub"></a>
    </td>
  </tr>
</table>

Questions, ideas or a project you built with Specpilot? [Open an issue](https://github.com/reaptheshift/specpilot/issues) or write to me.

## License

[MIT](LICENSE): free to use, change and share, including in commercial and client work.
