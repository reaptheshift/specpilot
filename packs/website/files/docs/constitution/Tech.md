# Tech: <Project>

> **How** it's built: which technologies we use and what for, how the pieces fit, coding conventions, services, prerequisites, run and deploy, checks. It points at the code instead of listing it.
> Part of the project's constitution, with [PRD.md](PRD.md) and [DB.md](DB.md). Only rows marked **Decided** count as decided; everything else is a starting point for discovery.

**Status:** 🟡 Website template — `/plan-project` fills it, with every version checked on the web (`<!-- verified: <URL>, <date> -->`) · **Last updated:** <date>

## 1. Tech stack and versions

| Piece | Choice | Version | Status | What for |
|-------|--------|---------|--------|----------|
| Kind of product | Website | — | Decided | The website template |
| Framework | Astro or Next.js | | Proposed | Chosen while planning (`website-planning` skill): Astro for a content site, Next.js when it behaves like an app |
| Language | TypeScript (strict) | | Decided | Every file with logic |
| Styling | Tailwind CSS, plain CSS where utilities can't say it | | Decided | The design system in `src/styles/global.css` |
| UI components | Our own, semantic HTML first; a library for the complex ones | | Decided | `site-components` skill, **Build or borrow** |
| Animation | CSS; GSAP only for what CSS can't do | | Decided | `site-motion` skill |
| Hosting | Cloudflare Workers or Vercel | | Proposed | Follows the framework and who pays (`website-planning` skill) |
| Database | Cloudflare D1 or Supabase | | Proposed | Everything visitors send is saved; none when the site takes no input |
| Content | Files in the repo or a cloud CMS | | Proposed | Follows who edits the site after launch |
| Admin dashboard | None, or a separate Next.js app at `admin.<domain>` | | Proposed | For a client's site (`site-admin` skill) |
| Validation | Zod | | Decided | Content, forms and settings |
| Lint / format | ESLint (design system, folders, accessibility), Prettier | | Decided | `project-setup` skill |
| Package manager | pnpm | | Decided | `pnpm add`, `pnpm exec`, `pnpm dlx`; never npm or yarn |

## 2. Architecture and project structure

### Where work runs

<What is built ahead of time, what runs on the server, what runs in the browser.>

### Main flows

<The 2–5 flows that matter, one line each, with where they live: a visitor finds the site and sends a form, a client changes a text.>

### Environments

| Environment | Branch | Address | What it's for |
|-------------|--------|---------|---------------|
| Local | any | localhost | development and every verification |
| Staging | `staging` | `staging.<domain>` | every change before it's live; private, closed to search engines, its own database and test email |
| Production | `main` | `<domain>` | the live site |

### Folder structure

The `folder-structure` rule: seven levels from tokens to pages, imports only go down, lint checks it. The project's own structure rule (`.claude/rules/project/structure.md`) wins.

### Pages and languages

| Page | Address per language | Layout | Structured data |
|------|----------------------|--------|-----------------|
| TBD | | | |

## 3. Coding conventions

The rules in `.claude/rules/` win; in short: only the design system's tokens and components; semantic HTML; hover only for a mouse; everything that opens and closes is animated both ways; every text lives in content files, in every language; static pages with a script only where it's needed; save first, email second.

### Design system

<Filled in M01: token groups, components with their props, breakpoints, fonts and their licenses. The live page: `/design-system`.>

## 4. External services and integrations

| Service | What for | Account owner | Status |
|---------|----------|---------------|--------|
| GitHub | The code, the checks and the deploys | TBD | Proposed |
| Google Search Console | Being found; sitemap | TBD | Proposed |
| Google Analytics 4 | Visits and conversions | TBD | Proposed |

### Prerequisites (before a milestone's first task)

Everything an agent cannot do itself: accounts, sign-ins, DNS steps, content and test resources. `/plan-project` turns this table into the checklist `docs/plan/PREREQUISITES.md`, and each milestone lists the item IDs it needs. They are provided before `/implement` or `/autopilot` starts that milestone (AGENTS.md § 3).

| Item | Where it goes | Provided by | Needed from |
|------|---------------|-------------|-------------|
| TBD | | | |

## 5. How to run and deploy

### Run locally

TBD (`project-setup` skill)

### Checks

The checks the implementer, verifiers and rework agents run. "All checks pass" in AGENTS.md means every available row passes.

| Check | Command | Status |
|-------|---------|--------|
| Type check | `pnpm typecheck` | planned (setup) |
| Lint: design system, folders, accessibility | `pnpm lint` | planned (setup) |
| Format | `pnpm format:check` (fix with `pnpm format`) | planned (setup) |
| Unit tests | `pnpm test` | planned (M01) |
| Production build | `pnpm build` | planned (setup) |
| All of the above in sequence | `pnpm checks` | planned (setup) |
| End-to-end tests | `pnpm test:e2e` | planned (M01) |
| Links | `pnpm test:links` | planned (M01) |
| Unlighthouse: every page, every category 90 or more | `pnpm test:lighthouse` | planned (M01) |
| Tests that use an outside system (AGENTS.md § 3) | behind a switch, kept out of the normal checks | planned when one exists |

### How changes are proven

How the verifiers prove that a change works (`proof-ladder` skill). Rung 1, the checks and tests above, applies to every change. For each interface, rung 2 is the tool that captures evidence of it, and rung 3 is what only you can confirm.

| Interface | Rung 2: automated proof | Command | Rung 3: your check |
|-----------|-------------------------|---------|--------------------|
| Web pages, in a browser | The UI check: breakpoints, overflow, accessibility, screenshots (`ui-verification` skill) | `pnpm ui-check --base-url <URL> --routes </a,/b> [--set core\|full] --out <dir>` (planned, setup) | Real phones and in-app browsers: the launch task's phone QA list |
| Speed, SEO and accessibility of every page | Unlighthouse on the production build (`site-testing` skill) | `pnpm test:lighthouse` (planned, M01) | — |
| Forms, booking, email | Test mode, staging's own database and inbox (`site-testing` skill) | `pnpm test:e2e` (planned, M01) | One real message and one real booking, at launch |

### Deploy

- **Staging:** pushing `staging` runs the checks and deploys to `staging.<domain>`. `/verify-milestone` pushes each verified milestone.
- **Production:** you merge `staging` into `main`; the same checks run, then the deploy.
- **Standing approval for staging** (pushing `staging`, and the database changes that go with it): <not given yet | given <date>, in <where>>. Production is never covered by it.

## Decisions log

| Date | Decision | Why |
|------|----------|-----|

## Open questions

- TBD
