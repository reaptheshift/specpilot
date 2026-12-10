# Specpilot

Start a web app that's ready for agentic, spec-driven development in Claude Code. By Miksadev.

One command creates a **Next.js + Supabase** app with everything already set up and checked: shadcn/ui, Prettier, ESLint boundaries and agent skills. It also adds the **Specpilot workflow**: a team of Claude Code agents that plans your app with you, then builds, verifies and fixes it task by task.

```
discovery → project docs → milestones → tasks → implement → verify → rework → manual QA
```

Each step runs as a separate agent with fresh context, so no agent judges its own work.

## Quick start

```sh
npx create-specpilot@latest
```

```
┌   Specpilot
│
◆  What are we building today?
│  ● Web app       SaaS, dashboards, internal tools, apps with accounts and data
│  ○ Mobile app    coming soon
│  ○ Website       coming soon
│
◆  Which stack?
│  ● Next.js + Supabase   recommended
│
◆  What should the project folder be called?
│  my-app
│
◆  Install our recommended VS Code extensions?
│  ◼ Prettier  ◼ Tailwind CSS IntelliSense  ◼ Material Icon Theme  …
│
◇  Create the Next.js app (Next.js 16)
◇  Add shadcn/ui
◇  Add Supabase (client libraries + local supabase/ folder)
◇  Add Prettier and ESLint boundaries
◇  Add the Specpilot workflow
◇  Install agent skills (shadcn, Supabase, React, design)
◇  Format and run the checks (lint ✓ · typecheck ✓ · format ✓)
◇  Create the git repository and first commit
│
◆  How do you want to start?
│  ● Start planning in Claude Code
└
```

It takes about a minute. Choose **Start planning in Claude Code**, describe your app in a sentence or two, and Claude Code opens in your new project and starts `/plan-project`.

**You need:** Node.js 20.12+, [pnpm](https://pnpm.io/installation) (`corepack enable pnpm`), git, and [Claude Code](https://claude.com/claude-code).

### Where your project goes

Run the command in the folder where you keep your projects. It creates `my-app/` there as a **standalone project with its own git repository** that you push to your own GitHub. You don't clone this repository, and your project doesn't stay linked to it: the workflow files are copied into the project. `.specpilot/manifest.json` records which version created it.

### Let your agent set it up

Paste this into Claude Code (or any coding agent):

```
Set up a new Specpilot project for me. Run `npx create-specpilot@latest --questions`,
ask me each question it lists, then run the command it gives with my answers.
```

The agent gets the same questions as JSON, asks you each one, and runs the installer without prompts:

```sh
npx create-specpilot@latest my-app --type web-app --stack nextjs-supabase --extensions all --yes
```

All options: `npx create-specpilot@latest --help`.

### Already have a Next.js app?

Run the command with your app's folder (`npx create-specpilot@latest .` from inside it). Specpilot adds its workflow and keeps every file you already have. If you wrote your own `AGENTS.md` or `CLAUDE.md`, Specpilot's version goes next to it as `AGENTS.specpilot.md` or `CLAUDE.specpilot.md` for you to merge. Then run `/setup-project` in Claude Code to add what the app is missing.

## What happens next

```
/plan-project <your idea> ── discovery ×2 ── PRD · Tech · DB ── milestones ── "approved"
  └─ /plan-milestone M01 ── tasks + prerequisites ── "approved"
       └─ you provide the prerequisites (keys, logins, content)
            └─ /autopilot M01 ── per task: implement → verify → rework → commit (in parallel)
                 └─ /verify-milestone M01 ── /qa M01 ── 🟢 Done ── /plan-milestone M02 …
```

| Command | What it does |
|---------|--------------|
| `/plan-project <description>` | Two rounds of discovery questions (four options each, one recommended; answer a whole round in one line), then fills the PRD, Tech and DB docs, splits the work into milestones and lists the prerequisites |
| `/plan-milestone M01` | Plans one milestone into tasks with a build order, asks the open questions, collects the prerequisites |
| `/autopilot M01` | Per task: implement → verify → rework → commit, every ready task in parallel; stops only when it needs you |
| `/implement T014` · `/verify-task T014` · `/rework T014` | One step by hand |
| `/verify-milestone M01` · `/qa M01` | The milestone checked as a whole, then manual QA in one sitting |
| `/plan-status` | Where the plan stands and the next command |

To watch the agents build: `node .claude/tooling/plan-view/server.mjs`. It's a local 3D view of the build order and the agents at work.

Each project also includes the full guide in `docs/agents/specpilot/` (start with `BEST-SETUP.md`).

## The ideas it's built on

- **Spec-driven.** The PRD (what), Tech (how), DB (data) and the task file are the spec. Agents don't change them silently: conflicts stop and ask.
- **No agent judges its own work.** Implement, verify and rework are separate agents. Verifiers need evidence; reading code doesn't count.
- **Prerequisites up front.** Every account, key and login is listed before the build starts, so nothing blocks halfway.
- **Parallel where the plan allows.** Tasks run as soon as what they depend on is done, each verified the moment it's built.
- **Weight matches risk.** Light mode for simple sites, full mode for apps, where a silent failure costs money or data.

## Roadmap

- [x] Web app: Next.js + Supabase
- [ ] Mobile app
- [ ] Website
- [ ] Visual planner: plan milestones and tasks in a local web page instead of the terminal
- [ ] `create-specpilot update`: take a newer workflow into an existing project, using the manifest to keep your edits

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
pnpm pack                                  # the tarball npm would publish
```

## License

[MIT](LICENSE): free to use, change and share, including in commercial and client work.
