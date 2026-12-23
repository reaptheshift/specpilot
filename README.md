<div align="center">

<img src="assets/loxper.png" alt="Loxper in 8-bit: Sveta on his stand summons Rade 2 to task T005 while Rade 1 builds, Toma checks T003, Spasa mends T007 and Vida pokes the big build, a half-built rover" width="100%">

<br>

[![npm](https://img.shields.io/npm/v/create-loxper?style=flat-square&color=d9a13a&label=create-loxper)](https://www.npmjs.com/package/create-loxper)
[![Tests](https://img.shields.io/github/actions/workflow/status/reaptheshift/specpilot/test.yml?branch=main&style=flat-square&label=tests)](https://github.com/reaptheshift/specpilot/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-34d399?style=flat-square)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A520.12-7dd3fc?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Built for Claude Code](https://img.shields.io/badge/built%20for-Claude%20Code-d97757?style=flat-square)](https://claude.com/claude-code)

**Spec-driven agentic development.** A crew of five robots in Claude Code talks your idea through with you, plans it, then builds, checks and tries to break it, milestone by milestone.

[Quick start](#quick-start) · [Meet the crew](#meet-the-crew) · [What you get](#what-you-get) · [How it works](#what-happens-next) · [The world](#the-world) · [Roadmap](#roadmap) · [Creator](#created-by)

</div>

---

One command sets up a project for the **Loxper workflow**: a crew of Claude Code agents that first understands your idea (a real conversation, then questions with a recommended answer), hands you **one plan** to approve, and only then builds. You don't choose a technology up front: once Sveta knows your project, he recommends one of our templates (a **web app** on Next.js + Supabase, or a **website** in Astro or Next.js) or none, for any language, and you decide.

```
talk it through → one plan, approved → setup → every key and account → tasks → build → check → try to break it → your tour
```

Each step runs as a separate agent with fresh context, so no agent judges its own work.

| Path | Status in 0.6 |
|---|---|
| **New web app with the Next.js + Supabase template** | Ready: the path this release is built and tested for |
| **New website with the website template** (Astro or Next.js) | New: every recipe in it is tested on real Astro and Next.js builds; a whole site from idea to launch hasn't been run with it yet |
| New project without a template (any language) | Early: planning works the same way; setting up the chosen technology is done by the agents and not yet stress-tested |
| Adding Loxper to an existing project (`/adopt-project`) | Early: not yet aligned with the new planning flow or tested on a real codebase. Commit everything and back up your database first |

> **Loxper was called Specpilot until 0.5.** Projects made with it keep working: `npx create-loxper@latest update` brings one over ([below](#coming-from-specpilot)).

## Meet the crew

Loxper was a factory I drew as a kid: the place where all my robots were made. These five came out of it. Each has one job in the workflow, and a voice that comes from that job.

| | Robot | Job | How it sounds |
|---|---|---|---|
| 🟡 | **Sveta** | The orchestrator. Plans with you, decides who goes next, keeps everyone out of each other's way | Calm, in counts. His first words tell you whether you have to do anything |
| 🟠 | **Rade** | The implementer. Builds one task exactly as written | Short, verbs first: "Built." "Stuck." |
| 🟢 | **Toma** | The verifier. Checks a task or a whole milestone, with evidence | Flat and exact: "seen", "seen failing", "not seen" |
| 🟣 | **Vida** | The QA agent. Uses the product like real people and tries to break it | Curious, full of what-ifs |
| 🔴 | **Spasa** | The reworker. Mends exactly what was found, nothing more | Unhurried, a little old-fashioned |

**Sveta** floats a little above the floor, because someone has to see all of it at once. He never builds and never judges: "A pass is not mine to give. My word is not evidence." He thinks in counts and order, plans in tasks rather than hours, and never names a day the plan doesn't hold. Every command that talks to you is Sveta, and his first line always answers the question you have at 2 a.m.: do I need to do anything? "Two things need you before M02 can start." When a run ends with nothing blocked, nothing parked and the milestone check passed, he says one word: **"Mir."** It means peace. His own name comes from *svet*, the world: he's the one who sees all of it.

**Rade** builds what the task says, not what you meant, and he'd rather build than talk about building. He reads the whole task before he lifts the hammer and goes back to its criteria before he says "Built." Never "done": done is yours, after your tour. Standing still is the worst thing that can happen to him, so when a key is missing he says exactly which: "Stuck. T014: no Stripe test key in the env. Need P04." Anything he notices outside his task he leaves alone and writes down: "Not mine. Noted."

**Toma** is *neverni Toma*, doubting Thomas. He believes evidence he can open (a check's output, a screenshot, a test he ran), not a sentence, whoever wrote it. He isn't cruel; he starts from "not proven" and stays there until the evidence moves him, so a pass from him is worth something. He has a word for each verdict: **seen**, **seen failing**, **not seen** (he won't guess either way) and **needs a person**. "T007: AC3 seen failing, Major: an empty title is saved." His only joke: "I'd trust you, Rade. I'd also check."

**Vida** finds what nobody wrote down. The verifiers check what was promised; she uses the thing like a real person in a hurry: phone size first, twice, empty, 200 characters, an emoji, back, offline. Her favorite find is a screen that says "Done!" with nothing behind it. A trickster with a very tidy notebook: every find comes with steps. When nothing breaks she's almost disappointed: "Boring. Good boring." When a find is serious she stops joking.

**Spasa** keeps the repair bench. He mends exactly what's on the list, checks that it passes and hands it back, without a word about whose fault it was: "Rade built what the task said. The task missed a case." Ask him to add something while he's in there and you get: "Only what's on the list. Not a screw more." If a fix comes back a third time he puts his tools down: "Twice mended, twice returned. That's not a loose screw, that's the wrong part."

When several of one kind work at once, they're numbered like units off the same line: **Rade 1** builds T004 in bay 1 while **Rade 2** builds T005 in bay 2, and **Toma 2** checks T005 when it's built.

A run sounds like this:

```
Sveta    Checked: clean tree, on main, M01 approved, 3 of 3 prerequisites in. Starting M01: 14 tasks, widest wave 4.
Sveta    Rade 1, 2 and 3: T001, T002, T003.
Rade    Built. T002: the app shell renders on every surface. Checks green.
Toma    T001: 6 of 6 seen.
Rade    Stuck. T003: no Supabase service key in the env. Need P02.
Sveta    One thing needs you: T003 waits for P02 (the Supabase service key). T001 and T002 have landed.
  ⋮
Vida   M01: 1 to fix in the run (Q01, T007), 1 for the owner, 1 later. Found one.
Spasa  T007, round 1: mended, checks green. The finding was right; two lines.
Sveta    Mir. 14 of 14 landed, milestone check passed. Next: your tour, /qa M01.
```

The voice never bends the facts. Each robot gets **one line** at the end of its report, and Sveta gets his messages to you. Task files, verification reports, commits and every status stay plain, and a line adds nothing the report doesn't prove. They speak Serbian too when you choose it: "Stojim." "Viđeno: radi." "Mir."

## Spec-driven agentic development

Most AI coding starts with a prompt and ends with code nobody fully planned. Loxper turns that around.

**Spec-driven:** before any code, you and the agents write down what's true about the app: what it does (`PRD.md`), how it's built (`Tech.md`), what data it keeps (`DB.md`), and then milestones and tasks, each with clear "done when" criteria. That written spec is the source of truth. Code follows it, and a change starts in the spec.

**Agentic:** the crew does the work, each with one job and a fresh context: Sveta asks you the questions and runs the build, Rade builds one task, Toma checks it with evidence, Vida tries to break each finished milestone, Spasa fixes only what was found. They run in parallel where the plan allows and stop when they need you: for a decision, a key or a login.

Together: you decide *what* gets built and approve each step; the agents do the building and prove it works. The result is an app you can explain, because every part of it traces back to something you agreed on.

## Quick start

```sh
npx create-loxper@latest
# or
pnpm create loxper
```

<p align="center">
  <img src="assets/demo.svg" alt="create-loxper asks for the language, the folder and the VS Code extensions, adds the Loxper workflow and shows the prompt to paste into Claude Code" width="100%">
</p>

**On Windows,** paste this into PowerShell instead. It works with the settings Windows comes with, and offers to install Node.js if you don't have it:

```powershell
irm https://raw.githubusercontent.com/reaptheshift/specpilot/main/install.ps1 | iex
```

If you have Node.js and PowerShell says that *running scripts is disabled on this system*, write `npx.cmd` instead of `npx` and any command here works: `npx.cmd create-loxper@latest`.

It asks, in this order:

1. **Your language:** English or Serbian (*srpski*: Latin script, ekavian, plain language). Loxper switches to it right away, and so do the agents. Code and docs stay in English.
2. **Where the project goes:** a new folder's name, or leave it empty to use the folder you're in. An empty folder becomes a new project; a folder with files is an existing project ([below](#already-have-a-project)).
3. **The VS Code extensions** it installs for you.
4. **How many agents** may build at the same time.

It doesn't ask what you're building or with what: that's the conversation that comes next. If you already know, choose **Advanced** on the last screen, or name the template: `npx create-loxper@latest my-site --type website`.

Loxper only sets the project up; it never starts anything by itself. At the end it shows what to do next: open the project in VS Code, start Claude Code, and paste the prompt it prints (`/plan-project`, on a line of its own so it's easy to select), or start Claude Code with it from the terminal (`cd my-app && claude "/plan-project"`). Sveta asks you about the project and talks it through with you: the problem, the people, whether anyone signs in or pays, who changes the content, whether you have a design. Then he recommends what to start from, and asks two rounds of questions about what's still open: the product, its surfaces, the data, and outside services such as email, payments and webhooks. You approve one plan, and then it sets up the project (with the web app template, a starter app) and collects every key and account with you. It also lists, with a line each, the commands that come after: to plan (`/plan-milestone`, `/plan-status`), to build (`/autopilot` for a whole milestone, `/implement` for one task) and to check (`/verify-milestone`, `/qa`).

**You need:** Node.js 20.12+, [pnpm](https://pnpm.io/installation) (only for a template; `npm install -g pnpm`), git (if it's missing, Loxper offers to install it: winget on Windows, Homebrew on a Mac), [VS Code](https://code.visualstudio.com) and [Claude Code](https://claude.com/claude-code). Loxper is made for working in VS Code with Claude Code: it installs the recommended VS Code extensions for you.

### With or without a template

| | What you get | Planning covers |
|---|---|---|
| **Web app template** | Next.js + Supabase, decided, with its rules, skills and checks. Its starter app is built once you approve the plan, in the layout the plan chose | The product, its surfaces, the data and outside services |
| **Website template** | Rules, skills and tested recipes for any website. No starter app: the pages are built from your design and your plan | Astro or Next.js, hosting, the design, the content, languages, forms and who edits the site |
| **Without a template** | The Loxper workflow on its own, for any language or framework: a CLI in Rust, a Python tool, a Django site… | The technology too: `/plan-project` chooses it with you, then sets up the project's own rules and checks |

Either way you get the same spec-driven workflow: milestones, objectives and tasks, built by the crew and checked by an independent verifier.

**Sveta recommends, you decide.** After the first conversation he says what your project is and which of the three he'd start from, with the reasons. Take it, choose another template, or go without one. If you choose a template that doesn't fit, he asks once whether you're sure and says why ("you said people sign in, and the website template has no parts for that"), then does it your way. The template can be changed until the app is built.

### The website template

For landing pages, company sites, portfolios, blogs and campaign pages. You describe the site; Sveta recommends **Astro** (people read it) or **Next.js** (people use it) and says why. Then the crew builds it:

- **From your design** (Figma, HTML and CSS, or pictures), including the phone and tablet versions it doesn't have. No design? The crew makes one from your answers and shows you one finished page before the rest. Either way a small **design system** comes first, and nothing is built outside it.
- **Components with rules:** a header that hides when you scroll down and comes back when you scroll up, a phone menu that locks the page behind it, accordions that open in plain CSS, dialogs, forms. Hover effects never stick on touch screens.
- **In every language you need,** each at its own address, with its own titles, descriptions and share images.
- **Every message is saved,** then emailed, so a failed email never loses one.
- **Found and read:** meta tags, structured data, sitemap, `llms.txt`, Markdown pages for AI agents, Google Search Console and Analytics.
- **Staging first:** the crew works on the `staging` branch (`staging.your-domain`). You merge to `main`, and that's what's live.
- **Checked before launch:** end-to-end tests, broken links, and Unlighthouse on every page: 90 or more, with 100 as the goal.
- **For a client:** an admin dashboard at `admin.their-domain` for content, messages and the main numbers.
- **After launch:** `/site-checkup` every month: what broke, what expires, whether messages still arrive, speed, links, Google and visitor numbers, with a part ready to send to the client.

### Where your project goes

Run the command in the folder where you keep your projects, and it creates `my-app/` there. Or make an empty folder first, open it, and leave the folder question empty: the project is built right in it. Either way it's a **standalone project with its own git repository** that you push to your own GitHub. You don't clone this repository, and your project doesn't stay linked to it: the workflow files are copied into the project. `.loxper/manifest.json` records which version created it.

### Let your agent set it up

Paste this into Claude Code (or any coding agent):

```
Set up a new Loxper project for me. Run `npx create-loxper@latest --questions`,
ask me each question it lists, then run the command it gives with my answers.
```

The agent gets the same questions as JSON, asks you each one, and runs the installer without prompts:

```sh
npx create-loxper@latest my-project --extensions all --yes
npx create-loxper@latest . --language sr --yes            # in this folder, everything in Serbian
npx create-loxper@latest my-site --type website --yes     # advanced: start from the website template
npx create-loxper@latest my-app --type web-app --yes      # advanced: start from the web app template
```

All options: `npx create-loxper@latest --help`.

### Update a project to a newer Loxper

```sh
npx create-loxper@latest update            # from inside the project
npx create-loxper@latest update --dry-run  # only show what would change
```

It updates the workflow files (agents, commands, skills, rules, `AGENTS.md`, `CLAUDE.md`) that you haven't changed. A file you edited that the new version also changes is never overwritten: the new version goes to `.loxper/incoming/` for you to merge. Your app code, your docs and your settings are never touched. Commit first, then review the result with `git diff`.

Always run it as `create-loxper@latest`: `npx` can otherwise reuse an older copy it saved before. Loxper tells you when a newer version is out, and `update` never takes a project back to an older one.

### Remove Loxper from a project

```sh
npx create-loxper@latest remove            # from inside the project
npx create-loxper@latest remove --dry-run  # only show what would be removed
```

It deletes the workflow files Loxper added that you haven't changed, and `.loxper/`. It keeps your code, every file you edited, and what you and the agents wrote (the filled-in docs, `docs/plan/`, `docs/discovery/`). Commit first: `git checkout .` brings it all back.

### Already have a project?

> **Early.** Adopting an existing project hasn't been aligned with the new planning flow or tested on a real codebase yet. Commit everything, tag the commit, and back up your database before you try it.

Any project, in any language. From inside its folder (a git repository with everything committed):

```sh
npx create-loxper@latest .
```

It adds the workflow, keeps every file you have, changes no code and commits nothing, so `git status` shows exactly what it added. It doesn't try to work out your stack: that's `/adopt-project`'s job. By default it adds no template; for a Next.js app you can add the Next.js + Supabase template's rules and skills (`--type web-app`), never its starter code. If you wrote your own `AGENTS.md` or `CLAUDE.md`, Loxper's version goes next to it as `AGENTS.loxper.md` or `CLAUDE.loxper.md` for you to merge.

Then run **`/adopt-project`** in Claude Code. It reads the code, writes the PRD, Tech and DB docs as the project is today, reports what's missing (checks, tests, structure) and where the code differs from the rules, and lets you choose: adopt as-is, align in a dedicated milestone, or align as you go. It never rewrites code by itself. After that, `/plan-project` plans what comes next.

Or let your agent do it:

```
Add Loxper to this project. Run `npx create-loxper@latest --questions` and follow its
"existingProject" steps.
```

## What you get

With the Next.js + Supabase template: the workflow, the rules and skills, and the Next.js MCP right away; once you approve the plan, a Next.js app that passes lint, typecheck, format and a production build, committed as the project's starting point. Claude Code loads all of this as soon as you open the project:

| | |
|---|---|
| **The stack, decided** | Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui, Supabase, Zod, at exact versions, and recorded as **Decided** in `docs/constitution/Tech.md` |
| **Starter code** | Supabase clients for the browser, the server and the session proxy (`src/lib/supabase/`, `src/proxy.ts`), Zod-checked env (`src/lib/env.ts`), the logger (`src/lib/logger.ts`), global styles in `src/styles/`, `.env.example` |
| **22 slash commands** | `/plan-project`, `/plan-milestone`, `/autopilot`, `/implement`, `/verify-task`, `/rework`, `/qa`, `/plan-status`, plus the single-feature flow: `/plan-feature`, `/review`, `/security-audit`, `/validate`, `/commit`, `/push`, `/deploy-staging` … |
| **13 agents** | the crew (Rade the implementer; Toma the task, objective and milestone verifier; Vida the QA agent; Spasa the reworker; Sveta is the main session) and the template's agents for single features: planner, reviewer, security auditor, tests, UI QA, git agent, orchestrator |
| **26 skills** | 20 Loxper skills (the crew, discovery questions, project foundation, prerequisites, the proof ladder, design quality, UI verification, folder structure, validation, testing …) and 6 vendor skills pinned to exact versions: shadcn, Supabase, Postgres best practices, React best practices, web design guidelines, find-skills |
| **Coding rules** | always-on rules for code style, simplicity, folder structure, backend placement, env vars, frontend, server and tests |
| **Project docs** | `AGENTS.md` (the workflow rulebook), `CLAUDE.md` (the stack guidance), and PRD, Tech and DB templates that `/plan-project` fills in |
| **Guard rails** | force pushes and Supabase deploys are blocked; `git push` and PR merges always ask you first |
| **Tooling** | a UI check (Playwright + axe, screenshots across viewports) and plan-view: the **Plan overview** page (your plan drawn from the docs, with technology icons and diagrams) and a live 3D view of the crew building your milestone, and **the world**: your plan as an 8-bit map you walk through ([below](#the-world)) |
| **MCP** | the Next.js MCP (version-matched docs, the running app's errors) from the start; the Supabase MCP, scoped to your staging project and read-only, once you provide it |
| **VS Code** | Claude Code for VS Code, Prettier, Tailwind IntelliSense, Material Icon Theme and 7 more extensions installed, format on save |

## What happens next

```
/plan-project <your idea> ── intake ── template? ── round 1 ── round 2
   ── one plan: foundation · PRD · Tech · DB · milestones · prerequisites ── "approved"
   ── setup: the project, its rules and checks ── prepare: every key and account, checked
     ├─ one at a time: /plan-milestone M01 ── /autopilot M01 ── /verify-milestone ── /qa ── 🟢 ── M02 …
     └─ all at once:   /plan-milestone all ── /autopilot all ── /qa ── 🟢
```

| Command | What it does |
|---------|--------------|
| `/adopt-project` | For an app that existed before Loxper: scans it, writes the docs as it is today, reports the gaps, lets you choose how far to align |
| `/plan-project <description>` | A conversation about your idea, then two rounds of questions (four options each, one recommended with its reason; answer a whole round in one line), then one plan to approve: the foundation, PRD, Tech, DB, milestones and prerequisites. Then it sets up the starter app and collects every prerequisite with you |
| `/plan-milestone M01` · `all` | Plans one milestone (or every one) into tasks with a build order, and asks the open questions |
| `/autopilot M01` · `all` | Per task: implement → verify → rework → commit, every ready task in parallel; with `all`, the whole project milestone by milestone; stops only when it needs you |
| `/implement T014` · `/verify-task T014` · `/rework T014` | One step by hand |
| `/verify-milestone M01` · `/qa M01` | The milestone checked as a whole, then manual QA in one sitting |
| `/plan-status` | Where the plan stands and the next command |

To see the plan and watch the crew build: `node .claude/tooling/plan-view/server.mjs`. Its **Plan overview** page draws your plan from the docs; the 3D view shows the build order and the crew at work; **the world** lets you walk through it.

Each project also includes the full guide in `docs/agents/loxper/README.md`.

## The world

`http://127.0.0.1:<port>/world` (the same server) draws your project as an 8-bit world seen from above, and puts you in it. You make your own character (a name, and a photo if you like: it never leaves your browser), walk with the arrow keys and talk to the crew with Space.

- **It starts as an empty field.** Sveta stands at his post and tells you what to do first. As the plan is written, it appears on the map: the PRD, Tech and DB as buildings in the archive, each milestone as a yard of its own, each task as a lot in its yard, laid out in the order it will be built.
- **The big build.** Every project builds one machine on the assembly pad (a hut, a house, a rover, a rocket or a giant robot, by the size of the plan), drawn as a blueprint first. Each finished task fills in its part, milestone by milestone.
- **The crew at work.** While a run is live, Rade stands at the lots being built, Toma at the ones being checked, Spasa at the ones being mended, and Vida walks a finished yard trying to break it, numbered when several work at once.
- **They call you.** Anything that waits for you (a plan to approve, a missing key, a blocked task, your tour) puts a "!" over the robot or the building, and the robot calls you by name when you come near.
- **Three views:** `1` milestones (the whole map), `2` objectives (one yard), `3` tasks (walking height).
- **Each project looks different:** a meadow, a desert, snow, a neon city or a rust yard.

It only reads your plan; it never changes your project. The map can't talk to a running Claude Code session: when you want to ask the crew something the files don't answer, it gives you the prompt to paste.

## The ideas it's built on

- **Spec-driven.** The PRD (what), Tech (how), DB (data) and the task file are the spec. Agents don't change them silently: conflicts stop and ask.
- **No agent judges its own work.** Implement, verify and rework are separate agents. Verifiers need evidence; reading code doesn't count.
- **Understand, decide, then build.** A conversation about your idea comes first, one plan is approved, and only then is anything built, in the layout that plan chose.
- **Prerequisites up front, all of them.** Every account, key, MCP access and login is provided and checked before building starts, so nothing is mocked and nothing blocks halfway.
- **Parallel where the plan allows.** Tasks run as soon as what they depend on is done, each verified the moment it's built.
- **Weight matches risk.** Light mode for simple sites, full mode for apps, where a silent failure costs money or data.

## Roadmap

- [x] Web app: Next.js + Supabase
- [x] `create-loxper update`: take a newer workflow into a project, keeping your edits
- [x] The crew: five robots with names and voices
- [x] The world: your plan as an 8-bit map you walk through
- [ ] Mobile app
- [x] Website: Astro or Next.js, without a starter app
- [ ] A website built with the template from idea to launch
- [ ] An editor for clients: change text, pictures and translations on the site itself
- [x] The plan as a page: the Plan overview in plan-view
- [x] The QA agent: real usage and trying to break each finished milestone
- [ ] Projects without a template, stress-tested (a CLI, a Python tool)
- [ ] Adopting an existing project in the new flow, with git and database backups first
- [ ] Design in the workflow: when to ask, design systems from Figma or HTML
- [ ] A prepared code review per milestone, for people who read the code
- [ ] Visual planner: plan milestones and tasks in a local web page instead of the terminal

## Coming from Specpilot

Loxper was called Specpilot until 0.5. How it works didn't change: the name did, and the crew got their names. A project made with Specpilot keeps working as it is. To bring it over, commit everything, then run in the project:

```sh
npx create-loxper@latest update --dry-run   # see what changes
npx create-loxper@latest update
```

It moves `.specpilot/` to `.loxper/`, moves the guide to `docs/agents/loxper/`, renames the two lines of `.prettierignore` that name the old folders, and takes the newest workflow into the project like any update. If `.specpilot/incoming/` still holds files you haven't merged, it stops and lists them first. `npx create-specpilot` keeps working too: it runs `create-loxper` for you.

## Developing Loxper

```
packs/
  core/        the workflow every project gets (files/ is copied into the project as is)
  web-app/     the Next.js + Supabase pack: pack.json + files/
  mobile-app/  coming soon (pack.json only)
  website/     the website pack (Astro or Next.js): pack.json + files/, no starter app
src/           the CLI (TypeScript, @clack/prompts)
  stacks/      one module per stack: the setup steps it runs
```

A pack is a folder with a `pack.json` (label, status, stacks, vendor skills, editor extensions, project-owned files) and a `files/` tree. A new project type is a new pack folder, plus a stack module in `src/stacks/` when it has a starter app. The menu shows it as soon as its status is `available`.

```sh
pnpm install
pnpm build
node dist/index.js ../some-test-app        # run the CLI from source
pnpm test                                  # quick tests (also run on GitHub for every push)
pnpm test:e2e                              # creates real projects, runs them and updates one (about two minutes)
pnpm pack                                  # the tarball npm would publish
```

## Created by

<table>
  <tr>
    <td>
      <strong>Mihajlo Andjelkovic</strong> · Miksadev<br>
      I build web apps with agents, and Loxper is the workflow I use for it: extracted from client projects and an app in production, and released free for everyone.<br><br>
      <a href="https://www.linkedin.com/in/mihajlo-andjelkovic/"><img src="https://img.shields.io/badge/LinkedIn-Mihajlo%20Andjelkovic-0a66c2?style=flat-square&logo=linkedin&logoColor=white" alt="LinkedIn"></a>
      <a href="mailto:office@miksa.dev"><img src="https://img.shields.io/badge/Email-office%40miksa.dev-a78bfa?style=flat-square&logo=maildotru&logoColor=white" alt="Email"></a>
      <a href="https://github.com/reaptheshift"><img src="https://img.shields.io/badge/GitHub-reaptheshift-24292f?style=flat-square&logo=github&logoColor=white" alt="GitHub"></a>
    </td>
  </tr>
</table>

Questions, ideas or a project you built with Loxper? [Open an issue](https://github.com/reaptheshift/specpilot/issues) or write to me.

## License

[MIT](LICENSE): free to use, change and share, including in commercial and client work.
