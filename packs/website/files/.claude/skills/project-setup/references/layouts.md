# More than one app

## The website alone

Everything in the project root, as the recipes build it. Nothing to do.

## A website and an admin (the usual client project)

The website stays in the root. The admin is a small app of its own in `admin/`, created by the milestone that builds it, never before:

```text
src/  public/  …          the website
admin/                    a Next.js app: its own package.json, checks, login and deploy
pnpm-workspace.yaml       packages: ['admin']
```

- **They share a repository and a database, not code.** The website works when the admin is down, removed or not built yet.
- What both must agree on (table names, allowed statuses, content fields) is written in `docs/constitution/DB.md`, and the migrations live in one place, the website's `migrations/`.
- Each has its own Worker or project at the host, its own address (`admin.<domain>`, `staging-admin.<domain>`), its own secrets and its own checks. The root's `pnpm checks` runs both.
- The website's lint, type check and formatter ignore `admin/`.
- The deploy workflow gets a second job for the admin that runs only when `admin/` changed.
- Write the split into `.claude/rules/project/structure.md`.

What the admin is made of: `site-admin` skill.

## A website and a signed-in product

`app.<domain>` next to `<domain>`: the same split, the product in `app/`. When the product is the bigger half, start from Loxper's web app template instead and put the website beside it.
