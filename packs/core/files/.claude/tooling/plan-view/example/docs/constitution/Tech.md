# Tech: Team board (example)

> **How** it's built. An example that ships with plan-view; versions are the web template's pins on 2026-12-10.

**Status:** 🔵 Approved with the plan · **Last updated:** 2026-12-11

## 1. Tech stack and versions

| Piece | Choice | Version | Status | What for |
|-------|--------|---------|--------|----------|
| Framework | Next.js (App Router, `src/` dir) | 16.5.1 | Decided | Pages, layouts, Server Components, Server Actions |
| UI runtime | React | 19.2 | Decided | |
| Language | TypeScript (strict) | 5.9 | Decided | |
| Styling | Tailwind CSS | 4.2 | Decided | Utility classes and design tokens |
| UI components | shadcn/ui | 4.24.1 | Decided | Primitives in `src/components/ui/` |
| Database / backend | Supabase: Postgres, Auth, Realtime | CLI 3.6.0 | Decided | Data, sign-in by email link, live board updates |
| Validation | Zod | 4.6.7 | Decided | Env and every server input |
| Email | Resend | API v1 | Decided | Invite emails |
| Package manager | pnpm | 10 | Decided | |
| Hosting | Vercel | | Decided | Preview per change, production |

## 2. Architecture and project structure

### Where work runs

Pages and server code on Vercel; data, sign-in and live updates in Supabase; invite emails through Resend.

### Folder structure

One app with an area per surface: see `docs/discovery/foundation.md` § Code layout.

## Open questions

- Which Supabase region is closest to the team? Decide in M01.
