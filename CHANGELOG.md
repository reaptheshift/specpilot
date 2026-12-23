# Changelog

What changed in each version of `create-loxper` (called `create-specpilot` up to 0.5.0). To take a newer workflow into a project: `npx create-loxper@latest update` (add `--dry-run` to see the changes first).

## Unreleased

**Specpilot is Loxper now, and the crew has names: Sveta, Rade, Toma, Vida and Spasa. Your plan becomes an 8-bit world you walk through. There's a template for websites, and you no longer choose a template before anyone knows your project.**

- **No template question at the start.** Setup asks for the language, the folder, the VS Code extensions and how many agents build at once, and you start planning. `/plan-project` talks your project through first, then says what it is and recommends a start: one of our templates or none, with the reasons. You decide. If you pick a template that doesn't fit, it asks once whether you're sure and says why, then does it your way.
  - **Already know what you're building?** Choose **Advanced** on the last screen, or `--type website` / `--type web-app` as before.
  - **`--yes` without `--type` now means no template** (it used to mean the web app template). Scripts that want it: add `--type web-app`.
  - **Planning goes on in the same session** after the template is added, and the template brings its own VS Code extensions if you took ours at the start.
- **Loxper speaks Serbian too.** Pick *Srpski* in the first question and everything after it is in Serbian: the questions, the summary, the steps, the errors and what to do next. Before, only the agents did. `update`, `remove` and `setup` use the project's language by themselves. Code, commits and docs stay in English.
- **The first conversation covers more:** who signs in and what they may see, what people pay for, who changes the content after launch, and whether you have a design.
- **Windows:**
  - A one-line install for PowerShell that works with the settings Windows comes with and offers to install Node.js: `irm https://raw.githubusercontent.com/reaptheshift/specpilot/main/install.ps1 | iex`.
  - Commands Loxper prints work in PowerShell (`npx.cmd`, no `&&`).
  - VS Code is found when `code` isn't on the PATH, and installing pnpm no longer needs an administrator.
- **VS Code extensions are checked after installing,** tried again when one is missing, and the icon theme is switched on in every new project (before: only with the web app template).
- **New: the website template** (`--type website`), for landing pages, company sites, portfolios and blogs. `/plan-project` recommends Astro or Next.js from what you tell it, and where to host it, with the cost. There's no starter app: the crew builds your pages from your design and your plan.
  - **Design first:** from Figma, HTML and CSS, or pictures, with the phone and tablet versions made when they're missing. No design works too: the crew makes one from your answers. A small design system comes before any page, and nothing is built outside it.
  - **Tested recipes** for the parts that are easy to get wrong: the header and phone menu, accordions, dialogs, animations, the contact form (saved first, then emailed).
  - **Languages, search and AI agents:** every page in every language has its own address, titles and share image, plus structured data, sitemap, `llms.txt` and Markdown pages for agents.
  - **`staging` and `main`:** the crew works on `staging`, you decide when it goes live. End-to-end tests, a link check and Unlighthouse run before that, and tests never write to the live site.
  - **Selling one or a few products,** through your payment provider's own page: discovery asks about the provider, the success page, cross-sells and upsells.
  - **An admin dashboard for clients,** planned as its own milestone.
  - **`/site-checkup`** for a site that's live: checks everything without changing it, writes a report (with a part for the client) and fixes what you pick.
- **Change the template before anything is built:** `npx create-loxper@latest update --type website` (or `web-app`), and `--no-template` as before. `/plan-project` offers it when your idea fits the other template better.
- **New name: Loxper.** The package is `create-loxper` (`npx create-loxper@latest`, `pnpm create loxper`). `npx create-specpilot` still works: it runs `create-loxper` for you.
- **Your Specpilot project moves over with one update:** `npx create-loxper@latest update` moves `.specpilot/` to `.loxper/`, moves the guide to `docs/agents/loxper/` (with your edits, if you made any), fixes the two lines of `.prettierignore` that name the old folders, then updates the workflow as usual. It stops first if `.specpilot/incoming/` still holds files you haven't merged. Until you run it, every command still works in the project: `update --agents` changes the limit in place, and `setup` names the command for the version that made the project.
- **Meet the crew.** The agents are five robots, each with one job and a voice that comes from it: Sveta (the orchestrator, and every command that talks to you), Rade (builds), Toma (verifies), Vida (tries to break it) and Spasa (mends). Sveta's first line tells you whether you need to do anything; a clean run ends with "Mir." Each robot adds one line to the end of its report; task files, verification reports, commits and statuses stay as plain as before. Several of one kind at once are numbered by their bay: Rade 1, Rade 2. In Serbian too.
- **The world:** plan-view has a new page, `/world`. Your project as an 8-bit map seen from above: make your character, walk with the arrow keys, talk to the crew. The plan appears as you write it (a yard per milestone, a lot per task), the big build fills in as tasks finish, and the crew stands where the work is. Three views: milestones, objectives, tasks.
- **Reports can say a check didn't run:** the implementer's and reworker's `checks:` line takes `not run` (for example when a missing key stopped the task before any code).
- **The CLI intro:** the LOXPER title, and the crew with Sveta in the middle, each robot with its name and job under it.

## 0.5.0 · 2026-12-11

**Settle everything while planning, then build without questions: step-by-step guides for your setup steps, staging that gets the database too, and parallel builds that no longer trip over each other.**

- **Step-by-step guides for what only you can do:** a setup step with more than a couple of clicks (a dashboard, DNS, a hook) gets its own guide in `docs/plan/guides/`: what it is and why (and what was not chosen), which project to open, each click with its exact label and what's already selected, the warnings you'll see, and how to tell it worked. The agent walks you through it one part at a time.
- **No questions once `/autopilot` starts:** it checks everything first (the plan's approval, prerequisites, permissions) and puts whatever needs you into one message. It opens the live view without asking. Run with no scope, it takes the next milestone; a plan that's written but not approved yet is approved there with one question.
- **Permissions are checked while planning:** `/plan-milestone` lists the commands the build and the staging deploy will run, checks them against `.claude/settings.json`, and anything blocked becomes a setup item you agree to once, instead of a stop in the middle of a run.
- **An answer is never asked twice:** an approval you give in the planning questions is recorded as provided.
- **Env names written for you:** when a setup step needs a value in an env file, its name is already in the example env file, so you only paste the value.
- **Staging gets the database too (web-app template):** after a milestone passes its check, `/verify-milestone` applies its migrations, Edge Functions and their secrets to staging, then deploys the app. The new `node .claude/tooling/supabase-staging.mjs` (`check`, `push`, `functions`, `secrets`) can only reach the project in `.env.staging.local` and needs only the Supabase CLI login, not the database password. You approve staging's database changes once, not per milestone; production always asks.
- **Raw Supabase commands stay blocked in the template only:** `.claude/settings.json` in new web-app projects allows the staging tool and denies the raw `supabase db push`, `link`, `functions deploy` and `secrets set`. Projects without a template no longer get Supabase rules at all. `.claude/settings.json` belongs to your project, so `update` doesn't change it: in an existing web-app project, add `"Bash(node .claude/tooling/supabase-staging.mjs*)"` to `allow` yourself.
- **Tests that work side by side:** every copy of the project shares the local database, so tests now check only the seed's fixed records and the rows they create, never totals. A run no longer waits for a quiet database before each check.
- **Merge conflicts don't use up rework rounds:** when two finished tasks only added text to the same doc, the orchestrator keeps both and lands the task. Other conflicts get a landing rework that doesn't count toward the two rounds.
- **Fewer conflicts to begin with:** when three or more tasks would add to the same page or list, the first creates one empty file per later task and each fills its own. A task no longer links to a page another task builds, and a check that walks through another task's page depends on that task, so it isn't left for your tour.
- **Facts are checked, and checked again:** what a plan relies on about a framework or service is read in the installed version's own docs (the web for what isn't installed), and written into the task with that version. When the installed version changes, `/autopilot` checks the fact again before building. The template's rules now name two Next.js facts this caught: a layout doesn't protect its pages, and a page can't change its status code after streaming starts.
- **Blocked tasks resume on their own:** `/autopilot` resolves a blocker itself when it can (a decision you recorded through `/plan-milestone`, a service to restart, a check that passes now) and asks you only for what needs you, like a key or a product decision. A task cut off mid-build continues in its copy.
- **A shared service started from a copy is put back:** after such a task lands, the orchestrator restarts the service from the main project.
- **Intentional design isn't a finding:** the UI check's marks for text truncated on purpose, links inside sentences and small print are now documented, so they're set once in the component.

## 0.4.1 · 2026-12-11

**Less back-and-forth after a milestone: small doc fixes are made on the spot, and `/qa` only asks what needs you.**

- **Plans say what's planned:** the planner writes anything that doesn't exist yet as planned, with the milestone that builds it ("Planned, M02: …"), so the docs never claim something the code doesn't have.
- **Doc fixes don't become tasks:** when the docs don't match the code and the fix is a small docs change, the agents fix it in the run (or in `/qa`) and commit it, instead of adding a task, rebuilding and checking the milestone again.
- **Re-checks match the change:** after a docs-only change, the milestone check runs only the checks and compares the docs; no fresh clone or full UI check.
- **`/qa` only asks what needs you:** tasks whose checks all passed and that have nothing to try by hand are marked done automatically and listed. You answer the tour steps and the notes.

## 0.4.0 · 2026-12-11

**Smoother from the first question to the first build: readable questions, keys in the right file, the first milestone built in parallel, and agents you can watch at work.**

- **Questions that are easier to read:** during `/plan-project`, each intake question is now a bold line with at most two sub-questions as bullets and the example answer on its own line, instead of a paragraph. Questions in the rounds keep their setup to one sentence, with any longer explanation after the options. The "Here's what I understood" playback uses short bullets instead of tables.
- **Keys in the right file:** when `/plan-project` asks for keys, it says to copy `.env.example` to `.env.local` and put the values there. If real values end up in `.env.example`, it stops, tells you to move them to `.env.local` and rotate the secrets, and keeps the file out of every commit until it holds names only.
- **Watch the build:** `/autopilot` now asks before the first task whether you want to watch the run in the live view. If you say yes, it starts the viewer itself and gives you the address. The agents now appear at their tasks in every run, also in the first milestone, which builds without separate copies.
- **Prerequisites in the same session:** after you approve a milestone, `/plan-milestone` provides its new prerequisites right there (it starts local services itself and asks you only for what's yours), instead of sending you to `/plan-project`.
- **Conflicting answers get a question:** when two of your answers in `/plan-milestone` don't fit together, it asks one short follow-up instead of settling it for you.
- **Port clashes:** when another project's local Supabase holds the default ports, the project moves to its own ports; the other project is never stopped.
- **Fewer permission prompts:** staging deploys and other Vercel CLI calls no longer ask for approval; production deploys, promotions, rollbacks, removals and domain changes still do. `.claude/settings.json` belongs to your project, so `update` doesn't change it: copy the `allow` and `ask` lists from a new project if you want this.
- **One restart, at the end:** a new MCP connection (like Supabase's) is now the last step of Prepare, after every other item is done, with the restart, the sign-in and the next command in a short block of their own.
- **The first milestone builds in parallel:** right after the starter app, `/plan-project` installs the UI check and writes how each task gets its own copy of the project. From the first task of M01, tasks run in their own copies, prove their pages with the real UI check (no improvised stand-ins), and appear in the live view.
- **Staging shows verified work only:** after a milestone passes its check, `/verify-milestone` deploys it to staging itself and puts the address at the top of your tour. Tasks no longer deploy half-built work, and there's no separate "final deploy" task.
- **Your tour is only for you:** commands like deploys and log checks are run by the agents, and the tour keeps what needs a person: looking, a real phone, a real inbox, a decision.
- **A staging deploy must show the app:** a deploy now counts only when the deployment lists the app's routes or a page answers with the app's content; "Ready" alone is reported as unproven. Projects on Vercel get a `vercel.json` that sets the framework to Next.js before the first deploy, so a project created from the command line no longer publishes an empty site that answers 404 everywhere.
- **Shorter build notes:** `NOTES.md` only lists what needs work or your decision; harmless remarks stay in the task reports.

## 0.3.0 · 2026-12-11

**Plan first, then build: one conversation, one plan, one approval, then the starter app, every key, and a team that builds, checks and tries to break it.**

- **A new look:** Specpilot's colors now come from its campfire picture: a gold title in big pixel letters and the five agents (orchestrator, implementer, verifier, QA agent, reworker) in their own colors around a fire, taking turns to talk while it starts. The README opens with the campfire.
- **Fixed before the first real run:** tasks that depend on unverified-but-committed work are no longer blocked; "Verify: no" tasks land in separate copies; the release task (Go live) runs by hand after the milestone check; a resumed `/plan-project` never runs setup twice; the M01 Foundation fills in the project notes so tasks get their own copies; verification stays on local data; `update --agents` only changes the limit.
- **Early in this release:** projects without a template (planning works, setting up the chosen technology isn't stress-tested yet) and adopting an existing project (not yet aligned with the new planning flow: commit, tag and back up your database first).
- **Planning starts with a conversation:** `/plan-project` first talks your idea through with open questions (the problem, the people, the main flow, the business model, what exists) and plays back what it understood for you to confirm. Only then come the two question rounds with a ★, and every ★ now says why, from your answers.
- **What kind of thing to build:** without a template, the planner proposes the kind of product from what you told it (an installable web app, a mobile app, a desktop app, a tool…), with what each option means for you. With a template, it checks your idea fits the template and tells you when something doesn't.
- **Question banks per kind of project:** separate questions for web, mobile, command-line tools, APIs and other kinds, and for stores, SaaS, internal tools and marketing sites. The planner reads only the ones that fit, and still adds the questions your project raises that no list covers.
- **Several surfaces:** a website, user and admin dashboards, an organizer side… The planner asks where each one lives (one address or subdomains) and recommends one app with an area per surface, or several apps sharing code, from your answers, saying why.
- **One plan, one approval:** the foundation (what the product is made of, where it runs, the code layout, the environments, the costs), PRD, Tech, DB with a diagram of the core tables, the milestones and the prerequisites, approved together and committed.
- **The plan as a page:** `node .claude/tooling/plan-view/server.mjs` now has a **Plan overview** page that draws the plan from the docs, with technology icons, diagrams of where the app runs, the environments, the database and the milestones, and the prerequisites with what's provided.
- **The starter app comes after the plan:** with the template, creating a project installs the workflow, the skills and the Next.js MCP in about a minute. The app itself is built once you approve the plan, by the new `npx create-specpilot setup` (which `/plan-project` runs for you), in the layout the plan chose, and committed as the project's clean starting point.
- **The project's own rules:** after approval, `/plan-project` writes `.claude/rules/project/` (the structure, the surfaces, and without a template the stack's rules). They win over the general rules, and `update` never touches them. The template's rules now also work when the app lives in `apps/<app>/`.
- **Every prerequisite before building:** after setup, `/plan-project` walks you through every account, key, MCP access and sandbox the project needs, for every milestone, and checks each one before any building starts.
- **MCP servers:** template projects get the Next.js MCP (version-matched docs, and the running app's errors and routes) in `.mcp.json`; the Supabase MCP, scoped to your staging project and read-only, is added when you provide the project.
- **Plan everything, then build everything:** after the prerequisites, choose between planning one milestone at a time, or every milestone now (`/plan-milestone all`) and building the whole project in one run (`/autopilot all`), with a check of each milestone's tasks against what was really built before it starts.
- **Drop the template:** when the planner's fit check shows your idea doesn't fit the template, `npx create-specpilot update --no-template` turns the project into one without a template (only before the starter app is built); planning then chooses the technology with you.
- **Branches only where they're needed:** everything is built on `main` until the first public release, each finished task a commit of its own. The first public release starts a `stage` branch for the work after it; internal tools stay on `main`. No more branch per milestone.
- **`/plan-status`** now knows where planning stands (intake, the rounds, the plan, setup, prerequisites) and points you back to `/plan-project` until it's finished. With a whole-project build, you choose whether your manual QA comes after each milestone or at the end.
- **The QA agent:** once a milestone is finished and checked, a new agent uses it like real people would (phone and desktop sizes, long names, double clicks, back in the middle of a flow, signing up twice…) and tries to break its flows. What clearly breaks is fixed in the same run; product questions go to you; and you get a short tour of the core flows to try yourself. The planner writes each milestone's QA flows.
- **Checks where they pay off:** every task still passes the checks and its implementer's self-check with evidence, but only risky tasks (money, sign-in, data, security, outside services) and tasks that three or more others build on get a verifier of their own. Every milestone gets the milestone verifier and the QA agent, again after their fixes; objectives are verified only when you ask. About a third of the verifier runs for the same safety, and full-mode projects get one tour per milestone instead of a sitting per objective.
- **The QA agent follows the whole chain:** it doesn't trust a success message; it checks the email that was sent and its link, the database rows, and the provider's test mode, then continues the flow from there (for example a password reset from the request to signing in with the new password). It can drive a browser tool such as Claude in Chrome.
- **plan-view figures move like people:** the QA agent joins the live view (a violet robot gripping a magnifying glass and a checklist that inspects a milestone's tasks, throws edge-case inputs at them while its antenna glows, raises an alert on a problem and gives a thumbs up at the end); speech bubbles show what the agents say to each other ("T004, you're up", "Checks pass ✓", "Found one: …"), with a switch to hide them; the demo follows the new order (own verifier only for Verify: yes tasks, then the milestone check); and the builder, the verifier and the orchestrator get motion-captured work clips: a real hammer swing, a slow look-around, a nod, a spell-cast summon.
- **Tests from the promise, not from the code:** implementers write a test for each acceptance criterion, named after it, before writing the code, and see it fail first. Verifiers reject tests that only restate what the code does.
- **Docs that stay true:** every milestone check now confirms the PRD, Tech and DB docs and the project's rules still match the code; a difference goes back to the task that changed the code.
- **Shared contracts:** the planner names what several tasks rely on (an endpoint's shape, an event, a status value, a table's meaning), one task defines it, the others depend on it, and two tasks never change the same contract at the same time, even in separate copies.
- **Cost you can see:** every autopilot run reports whether the agent limit mattered, so you can lower it where more agents only used up your Claude usage.
- **How many agents at once:** a new question (and `--agents`): light 4, normal 10 (the default), high 20, max 30, or a number up to 50, with a hint about what your computer runs comfortably. Change it later with `npx create-specpilot update --agents <n>`.
- **Milestones in parallel:** `/autopilot all` builds milestones that don't depend on each other at the same time, in one run with one orchestrator: every task in its own copy, landing one at a time. Each run starts with a tag, so you can always go back.
- New projects get recent versions: Specpilot now checks for newer releases of the tools it installs every week and adopts them once its tests pass.
- **Tagline:** Specpilot is *spec-driven agentic development*; the README explains what that means.
- **With or without a template:** the first question is now whether to start from a template. The Next.js + Supabase template works as before. Without a template you get the Specpilot workflow on its own, for any language or framework (`--no-template`); it needs no pnpm and takes seconds.
- **Existing projects, in any language:** `npx create-specpilot@latest .` adds the workflow to a project that already exists, without trying to work out its stack: it requires a git repository with everything committed, keeps every file, changes no code, commits nothing, and leaves `Tech.md` blank for `/adopt-project`. It adds no template by default; a Next.js app can take the template's rules and skills (`--type web-app`). Run with no folder inside a project's repository, it asks whether to add Specpilot there.
- **`/adopt-project`:** a new command for projects that existed before Specpilot. It reads the code (whatever it's built with), writes PRD, Tech and DB as the project is today, reports the gaps, and lets you choose how far to align. `/plan-project` then plans what's next, and its Foundation milestone only completes what's missing.
- **The proof ladder:** how a change is proven, in any kind of project. 1: tests prove the logic. 2: a tool proves what the user sees or uses (the browser UI check for web pages; simulator screenshots, output snapshots or recorded input elsewhere). 3: what only you can confirm waits for your check, and is never passed by an agent. `Tech.md` § 5 now has **How changes are proven**, one row per interface; the verifiers, the implementer and rework follow it (new `proof-ladder` skill).
- **Rules for every project:** `code-writing` (now with small files: one job per file, around 300 lines as the signal to split), `simplicity` and a by-feature `folder-structure` rule come with the core, written for any language. The template keeps its Next.js folder structure and moves its TypeScript and React conventions to a new `typescript-react` rule.
- **Setup only, then a prompt:** the CLI no longer opens Claude Code itself. It sets the project up and ends with the next steps: the prompt to paste into Claude Code (`/plan-project`, or `/adopt-project` for an existing project), the command that starts Claude Code with it from the terminal, and the commands that come after. `--start` is gone; `--idea` now goes into the printed prompt.
- **Build in the folder you're in:** leave the folder question empty. The folder question now comes first: an empty folder becomes a new project, a folder with files gets the existing-project questions.
- **Serbian:** the first question is the language the agents talk to you in. Serbian (`--language sr`) adds a rule: the agents talk to you in Serbian (Latin script, ekavian, standard words, plain language), while code, commits and docs stay in English. Specpilot's own messages are still in English.
- **Easier to start:** the prompt to paste sits on a line of its own, and the commands that come after are listed by what they're for: plan, build, check. If the `claude` command isn't installed, it says where to get Claude Code.
- **Claude Code for VS Code** is now one of the recommended extensions, in every project.
- **`create-specpilot remove`:** takes Specpilot out of a project. It deletes only the workflow files nobody changed, and keeps your code, your edits and your docs. `--dry-run` shows what it would remove.
- **Always the newest:** Specpilot tells you when a newer version is out (one quick check on npm, skipped when offline), and `update` refuses to take a project back to an older version.
- **A stopped setup leaves nothing behind:** if setting up a new project fails or you press Ctrl+C, what was created so far is removed, so running it again starts clean. A half-finished setup is recognized instead of being mistaken for an existing project.
- **Git first:** Specpilot checks for git before asking anything, because the agents commit every task and you review Specpilot's changes with it. If it's missing, it offers to install it (Git for Windows with winget, or Homebrew on a Mac) or says how. `--no-git` still creates a project without a repository.
- **Windows:** the first commit failed on Windows, and folders with spaces in their path could break the setup; both are fixed.
- **pnpm on request:** when the template needs pnpm and it isn't installed, Specpilot offers to turn it on (`corepack enable pnpm`).
- **A new look:** a welcome box and Specpilot's colors (violet, sky, mint) in terminals that show them, plain text everywhere else.
- **VS Code:** the general extensions (icons, git history, `.env`, CSV, indentation) come with every project; the template adds Prettier, Tailwind and the web ones.
- **Automatic tests on GitHub:** the quick tests on Linux, macOS and Windows for every push, and a full end-to-end run (a real project, its checks, its dev server, `update`) on every push to `main` and every Monday.

## 0.2.0 · 2026-12-10

**The web app stack comes fully set up and decided.**

- **Starter code** in every new project: Supabase clients for the browser, the server and the session proxy (`src/lib/supabase/`, `src/proxy.ts`), Zod-checked env (`src/lib/env.ts`), the logger (`src/lib/logger.ts`), global styles in `src/styles/`, and a project README.
- **The stack is recorded as Decided** in `docs/constitution/Tech.md`, with the exact installed versions, so `/plan-project` discovery covers the product, the data and outside services, not technologies.
- **Pinned versions:** Next.js 16.5.1, shadcn 4.24.1, Supabase CLI 3.6.0, `@supabase/supabase-js` 2.120.0, `@supabase/ssr` 0.12.7, Zod 4.6.7 and the rest, plus the vendor skills at exact commits. Every project gets the same setup.
- **`create-specpilot update`**: updates the workflow files you haven't changed, puts the new version of a file you edited into `.specpilot/incoming/` to merge, and never touches your app code, docs or settings. `--dry-run` shows what would change.
- **VS Code:** the recommended extensions are installed by default.
- **Checks** now include a production build (`pnpm build`).
- **Removed** `BEST-SETUP.md` and the examples left over from the first project, a website.

## 0.1.0 · 2026-12-10

First release.

- `npx create-specpilot` / `pnpm create specpilot`: pick what you're building (web app; mobile app and website coming soon), and it sets up a Next.js + Supabase app with shadcn/ui, Prettier, ESLint boundaries, agent skills and the Specpilot workflow, runs the checks and makes the first commit.
- Can open Claude Code at the end and start `/plan-project`.
- Works for agents: `--questions` and `--yes`.
- Adds the workflow to an existing Next.js app without overwriting your files.
