# Layouts for the web template

The plan chooses the layout (`discovery-questions` → `references/layout.md`) and records it in `docs/discovery/foundation.md` § Code layout and `.claude/rules/project/structure.md`. `create-specpilot setup` always builds **one app in the project root**; this file says how each layout continues from there. Check every command and option below against the current docs on the web before using it (`nextjs-docs` skill; `<!-- verified: … -->` in Tech.md): these tools change between versions.

## A. One app, one area per surface

Nothing moves. Each surface is a route area in `src/app/`, composing the same features from `src/features/`:

```text
src/app/
  (site)/            the public website: its own layout, no sign-in
  dashboard/         the user dashboard: layout with its navigation, signed-in users
  organizer/         another dashboard, its own role
  admin/             admin only
src/features/<feature>/   one business capability, used by every surface that needs it
src/components/, src/lib/ shared, as the folder-structure rule says
```

- **Access per surface** is checked on the server in each area's layout and in every Server Action and route handler it uses, and enforced again by Row Level Security. Hiding a link is never access control.
- **Addresses.** Paths need nothing more. **Subdomains** (`admin.example.com`): rewrite by host in `src/proxy.ts`, next to the Supabase session refresh that is already there (one `proxy.ts`; read the Next.js docs on the proxy for this version first). Sessions across subdomains need the Supabase cookies set on the parent domain (`cookieOptions.domain`, in `src/lib/supabase/`). Locally, use `*.localhost` names or one path prefix per surface.
- **M01** sets up each area's layout, its sign-in requirement and the shared design.

## B. Several apps in one repository

M01's first task moves the starter into place, before any other task:

```text
apps/
  web/            the starter app, moved here unchanged (git mv keeps its history)
  admin/          a second app from the same starter, when the plan has one
packages/
  ui/             shared components and design tokens (shadcn's monorepo setup)
  supabase/       the Supabase clients, generated types and shared data access
  config/         shared TypeScript, ESLint and Prettier config
supabase/         migrations and functions stay at the root: one database for every app
pnpm-workspace.yaml   apps/* and packages/*
package.json          root scripts that run each check in every app (pnpm -r)
```

Steps, each verified against the current docs first:
1. `git mv` the app's files into `apps/web/`, keep Specpilot's files at the root (`.claude/`, `docs/`, `AGENTS.md`, `CLAUDE.md`, `.specpilot/`, `.mcp.json`), add `pnpm-workspace.yaml`, run `pnpm install`, and make sure `pnpm dev`, the checks and the build still pass from the root.
2. Move what both apps share into packages: the Supabase clients and env check (`packages/supabase`), the UI (`packages/ui`, with shadcn's monorepo setup so `shadcn add` writes there), and the config (`packages/config`). Internal packages need `transpilePackages` in each app's `next.config` and Tailwind's `@source` pointing at them, as the current docs say.
3. Create the other apps from the same pinned `create-next-app` and the same setup, wired to the shared packages.
4. ESLint boundaries per app, plus one rule: apps never import each other, only `packages/*`.
5. The root's one check command runs type check, lint, format check, tests and build for every app.
6. Hosting: one project per app on the host (on Vercel: the app's folder as the root directory), each with its own domain and env values.
7. Update Tech.md § 2 and § 5, `.claude/rules/project/structure.md`, and the Project-specific notes in `AGENTS.md` (ports per app, the Worktree setup).

The template's rules keep working: their path patterns (`**/src/…`) match code under `apps/<app>/src/` and `packages/<name>/src/`.
