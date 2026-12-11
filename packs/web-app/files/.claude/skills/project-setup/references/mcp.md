# MCP servers for the web template

Both live in the project's `.mcp.json`. Claude Code asks once to trust a project's MCP servers; a server added during a session works after Claude Code restarts.

## Next.js: `next-devtools` (installed with the project)

`create-specpilot` writes it, pinned like every other tool:

```json
{ "mcpServers": { "next-devtools": { "command": "pnpm", "args": ["dlx", "next-devtools-mcp@<pinned>"] } } }
```

(On Windows: `"command": "cmd", "args": ["/c", "pnpm", "dlx", …]`.) It gives version-matched Next.js docs (`nextjs_docs`, with the index resource) from the first day, and once the dev server runs (Next.js 16 and later), the app's errors, routes and metadata (`nextjs_index`, `nextjs_call`). Use it with the `nextjs-docs` skill: the bundled docs in `node_modules/next/dist/docs/` first, the MCP when they don't answer.

## Supabase: `supabase` (added in the Prepare step)

It needs the project's own Supabase project, so it's a prerequisite: the owner creates the **staging** project (never production) and gives its project ref (Project Settings → General). The agent then adds:

```json
"supabase": {
  "type": "http",
  "url": "https://mcp.supabase.com/mcp?project_ref=<staging project ref>&read_only=true"
}
```

- **Scoped to one project** (`project_ref`): without it the server reaches every project in the owner's account.
- **Read-only** (`read_only=true`): agents inspect tables, policies, logs and advisors and search Supabase's docs through it. Schema changes never go through the MCP: they're migrations, applied locally first (`server` rule, `backend-placement` rule).
- The owner signs in once: restart Claude Code, run `/mcp`, choose `supabase`, and log in in the browser. If a Supabase connector is also enabled in the owner's Claude account, it isn't read-only: turn it off for this project.
- **Agent checks it with:** a read-only call such as listing the tables or searching the docs; it answers for the staging project.

Prerequisite item, in `docs/plan/PREREQUISITES.md` (M01): "Supabase staging project + MCP sign-in", kind `MCP access`.

Sources, checked 2026-12-11: [Supabase MCP](https://supabase.com/docs/guides/ai-tools/mcp), [Next.js MCP guide](https://nextjs.org/docs/app/guides/mcp).
