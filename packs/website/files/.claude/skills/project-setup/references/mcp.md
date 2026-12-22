# MCP servers for a website

An MCP server lets the agent work with a service directly. They go in the project's `.mcp.json`. Claude Code asks once to trust them; a new one works after a restart, so collect them for the one restart at the end of the Prepare step (`prerequisites` skill).

## From setup, no account needed

| For | Entry |
|---|---|
| Astro projects | `"astro-docs": { "type": "http", "url": "https://mcp.docs.astro.build/mcp" }` <!-- verified: https://docs.astro.build/en/guides/build-with-ai/, 2026-12-22 --> |
| Next.js projects | `"next-devtools": { "command": "pnpm", "args": ["dlx", "next-devtools-mcp@<version>"] }` (on Windows: `"command": "cmd", "args": ["/c", "pnpm", "dlx", …]`) |

## When the project uses the service

The owner signs in once in the browser (`/mcp` in Claude Code). All of these are the vendors' own servers, checked 2026-12-22:

| Service | Address | Good to know |
|---|---|---|
| Figma | `https://mcp.figma.com/mcp` | On the free Starter plan about 20 calls a month: export pictures and the variables in as few calls as possible, or ask for a seat <!-- https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/ --> |
| Vercel | `https://mcp.vercel.com` | Can change projects: read with it, change with the owner's OK <!-- https://vercel.com/docs/mcp/vercel-mcp --> |
| Cal.com | `https://mcp.cal.com/mcp` | Event types, bookings, cancelling test bookings <!-- https://cal.com/docs/mcp-server --> |
| Google Analytics | Google's own server, read-only | Checks that visits arrive. Creating things goes through Google's APIs (`site-services` skill) <!-- https://developers.google.com/analytics/devguides/MCP --> |
| PostHog | `https://mcp.posthog.com/mcp` | Reads and writes; has a read-only mode <!-- https://posthog.com/docs/model-context-protocol --> |
| Microsoft Clarity | `@microsoft/clarity-mcp-server` | Reads recordings and reports <!-- https://learn.microsoft.com/en-us/clarity/third-party-integrations/clarity-mcp-server --> |
| Postmark | `@activecampaign/postmark-mcp` | Needs a server token: use the sandbox server's <!-- https://postmarkapp.com/lp/mcp --> |
| Sanity | `https://mcp.sanity.io` | Content and schemas <!-- https://www.sanity.io/docs/ai/mcp-server --> |
| Mux | `https://mcp.mux.com` | Ask for a read-only token unless it uploads <!-- https://www.mux.com/docs/integrations/mcp-server --> |
| Supabase | `https://mcp.supabase.com/mcp?project_ref=<staging ref>&read_only=true` | Staging only, read-only <!-- https://supabase.com/docs/guides/ai-tools/mcp --> |

**Cloudflare and GitHub** go through their command-line tools, `cf` and `gh`: `cf cli search "<what you want to do>"` finds the command, `cf docs search "<question>"` the documentation. Never put a name, domain or ID in a search.

## Rules

- **Only the vendor's own server gets real credentials.** A community server may read public docs, nothing else.
- Not on the list? Search the vendor's docs for "MCP", then for an API or a CLI. Only then use the browser with the owner.
- Prefer read-only, and staging over production.
- A key in `.mcp.json` is a key in Git: use the server's sign-in, or an environment variable.
