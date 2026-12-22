---
name: project-setup
description: Prepares an empty website project after the plan is approved - the framework without any starter pages, the checks that hold the design system and folders in place, the staging branch, GitHub and the deploy workflow, MCP servers, and where the admin app goes. Load in /plan-project step 7 and in the Foundation milestone.
---

# Project setup

**There is no starter app to copy, on purpose.** After the plan is approved you prepare an empty project: the framework, the checks and the settings. Every page, component and style is built from the approved plan by its tasks, starting with the design system.

## 1. After approval (`/plan-project`, step 7)

1. **The branch.** The approved plan is committed on `main`. Then `git switch -c staging`: from here on all work happens on `staging`. `main` stays as it is until launch.
2. **The empty project**, by the framework in Tech.md § 1: `references/astro.md` or `references/nextjs.md`. Check each version on npm first, pin it exactly and write it into Tech.md § 1. If the tested version in the recipe is older than the newest, use the newest, and read its upgrade notes when a step fails.
3. Run the type check, lint, format check and build. All pass on an empty project, or setup stops and says why.
4. Commit `Empty project`. **A resumed session looks for this commit** (or a `package.json`) and doesn't run setup twice.
5. Go on with **Ready for parallel building** in the `project-foundation` skill: the UI check, the Project-specific notes, one probe copy.

### Project-specific notes in AGENTS.md

Fill these in for a website:

- **Git:** the working branch is `staging`, from setup on. It deploys to `staging.<domain>`. `main` is what's live and deploys to `<domain>`; only the owner merges `staging` into it. Agents push `staging`, only after a milestone is verified, and never push anything else.
- **Staging deploy:** `git push origin staging`, then `gh run watch` the deploy workflow, then prove the address serves the new page. Database changes go out in the same workflow, before the site.
- **Design reference:** `src/styles/global.css`, `/design-system`, `docs/design/`.
- **Run the app:** `pnpm dev` on 4321 (Astro) or 3000 (Next.js). App for verification: the production build, `pnpm build && pnpm preview` (Astro) or `pnpm build && pnpm start` (Next.js).
- **Worktree setup:** `pnpm install --prefer-offline`; link `.env.local` and `.dev.vars` when they exist; the local database's migrations when there is one.

## 2. In Foundation (M01)

| What | Where |
|---|---|
| The design system and `/design-system` | `site-design` skill |
| Layouts, header, footer, 404 | `site-components` skill |
| Languages, the route table | `site-content` skill |
| `<head>`, sitemap, `robots.txt`, structured data | `site-seo` skill |
| End-to-end tests, links, Unlighthouse | `site-testing` skill |
| GitHub, hosting, staging's address and its lock | `site-services` skill, and `references/deploy.cloudflare.yml` as the workflow for Cloudflare |
| MCP servers | `references/mcp.md` |

**The deploy workflow** checks every push, deploys only what passed, then tests the live address: everything on staging, read-only tests on production. Vercel deploys by itself from its GitHub connection: there the workflow is only its `check` job, plus the smoke tests.

## 3. An admin app, or a second app

`references/layouts.md`.

## Rules

- Never copy pages, components or styles from another project "to start with". Tested recipes for hard components are in the `site-components`, `site-forms` and `site-motion` skills: use them when the plan needs that component.
- Loxper's files keep their bytes: setup never replaces `.claude/`, `docs/`, `AGENTS.md`, `CLAUDE.md`, `.loxper/` or `.vscode/`.
- Vendor skills went missing? Reinstall one at its pinned commit: the source, name and commit are in `.loxper/manifest.json` (or in `create-loxper`'s template for this version).
