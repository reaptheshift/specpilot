# Project guidance

## Stack

- A **website**, built with Loxper's website template: TypeScript, Tailwind, pnpm. **Astro or Next.js** is chosen with the owner while planning (`website-planning` skill) and recorded in `docs/constitution/Tech.md` § 1. Until that row says **Decided**, don't assume either.
- **There is no starter app.** After the plan is approved, `/plan-project` prepares an empty project (`project-setup` skill) and the agents build everything from the plan, starting with the design system.
- Package manager: **pnpm**. Use `pnpm add`, `pnpm exec`, `pnpm dlx`; never npm, npx or yarn.
- Astro, Next.js, Tailwind and Cloudflare change between versions. Look things up in their official docs (the MCP servers in `.mcp.json`, `cf cli search`, `node_modules/next/dist/docs/`) before writing config or code from memory.

## Always-on principles

Follow `.claude/rules/general/` (`code-writing`, `simplicity`, `folder-structure`) and the website rules: `design-system`, `markup`, `interaction`, `content`, `site-code`, `delivery`.

**The project's own rules win.** `.claude/rules/project/` holds what the approved plan decided for this website. Where they differ from the template's rules, follow the project's.

## Two processes

| Work | Process |
| ---- | ------- |
| Small fix or one-off change (a text, an image, one section) | Just ask; run the checks in Tech.md § 5 |
| Building the site, a new page type, a feature, the admin | Spec-driven workflow: `/plan-project`, `/plan-milestone`, `/autopilot`, then verification and your tour |

The spec-driven workflow's rulebook is `AGENTS.md` § **Spec-driven workflow** (roles, modes, work order, statuses, Definition of Done, and **Project-specific notes** for this repo). Before running any of its commands, acting as one of its agents or answering questions about it, read that section. Its **Project-specific notes** win over the command and agent files.

Its spec is the constitution in `docs/constitution/`: `PRD.md` (what), `Tech.md` (how), `DB.md` (data), plus the task files in `docs/plan/`. Guide: `docs/agents/loxper/README.md`.

To watch a milestone being built: `node .claude/tooling/plan-view/server.mjs`.

## Branches and addresses

`staging` is the working branch and deploys to `staging.<domain>`. `main` is what's live on `<domain>`. Only the owner merges into `main` (`delivery` rule).

## Skills

| Skill | Use when |
| ----- | -------- |
| `website-planning` | `/plan-project`: Astro or Next.js, hosting, data, CMS, admin, and the milestones of a website |
| `project-setup` | After approval: the empty project, its checks, MCP servers, branches |
| `site-design` | Reading a design or making one, the design system, pictures and other assets |
| `site-components` | Any component: navbar, accordion, dialog, buttons, sections, page types |
| `site-motion` | Anything that moves |
| `site-content` | Texts, languages, content files, a cloud CMS |
| `site-seo` | Titles, descriptions, sitemap, structured data, share images, favicons |
| `site-agents` | Making the site readable and usable for AI agents: Markdown pages, `llms.txt`, WebMCP |
| `site-forms` | Forms, booking, comments, stored visitor data |
| `site-services` | Hosting, domains, analytics, Search Console, consent, email |
| `site-admin` | The admin dashboard for a client |
| `site-testing` | End-to-end tests, links, Unlighthouse, the launch checklist |

Spec-driven workflow skills: `discovery-questions`, `project-foundation`, `prerequisites`, `proof-ladder`, `ui-verification`, `verification-orchestration`, `qa-testing`, `design-quality` (every UI task; the project's design wins over it), `parallel-runs`, `crew`.

Vendor skills (`web-design-guidelines`, `find-skills`) are installed by `create-loxper` at pinned versions; reference them **by name only**.

## Commands

`/plan-project` · `/plan-milestone` (`all` for every milestone) · `/implement` · `/autopilot` (`all` for the whole project) · `/verify-task` · `/verify-objective` · `/verify-milestone` · `/rework` · `/qa` · `/plan-status`

Once the site is live: `/site-checkup`, every month.

Checks: the Checks table in `docs/constitution/Tech.md` § 5. Proof of what visitors see: § 5 **How changes are proven**.
