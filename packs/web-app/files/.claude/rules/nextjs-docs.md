---
description: Doc-first Next.js—read version-matched official docs before App Router APIs
---

# Next.js docs

**Skip** when editing only `.claude/`, `CLAUDE.md`.

Before changing App Router, Server Actions, caching, middleware, or data fetching:

1. Follow the `nextjs-docs` skill
2. Prefer `node_modules/next/dist/docs/` (matches installed `next`)
3. If needed: MCP `nextjs-docs://llms-index` then `nextjs_docs` with an exact path
4. Project skills (`folder-structure`, `components`) win when stricter

Do not rely on training-data defaults. Flag deprecated patterns and use the documented replacement.

## Checked behaviors that change plans

Each was read in the installed docs. Check it again when `next` in `package.json` differs from the version named.

- **A layout doesn't protect its pages** (next 16.5.1, `app/guides/authentication.md` § Layouts and auth checks): the pages below still render and appear in the RSC payload. Every page and action that reads data checks access itself.
- **No status change after streaming starts** (next 16.5.1, `file-conventions/not-found.md`, `guides/streaming.md`): with a `loading.tsx` or a Suspense boundary above it, `notFound()` answers 200 with `noindex`, and `redirect()` becomes a client-side redirect. A real 404 or redirect status has to come from `src/proxy.ts` or a route handler.
