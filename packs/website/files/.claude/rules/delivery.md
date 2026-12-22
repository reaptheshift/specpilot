---
description: How a change reaches visitors - staging branch first, main is live, save before email, production is never written by tests, secrets
---

# Delivery

**Local → staging → production.** Nothing skips a step.

| Branch | Address | Who moves it |
|---|---|---|
| `staging` | `staging.<domain>`, private | Agents commit here. `/verify-milestone` pushes each verified milestone |
| `main` | `<domain>`, live | The owner, by merging `staging` into it |

- **Agents push only `staging`,** and only verified work, with `git push origin staging`. Never `main`, never by force.
- **GitHub runs the same checks** on every push, and deploys only when they pass.
- **Staging is a full copy:** its own database, its own email sandbox, no analytics. It's behind a login, `noindex`, and closed in `robots.txt`.
- **A visitor's message is saved before it's emailed** (`site-forms` skill). An email that fails never loses it.
- **Tests never write to production.** No forms, bookings or analytics events there. On staging, what a test creates it also deletes.
- **Secrets** live in the host's settings and in `.env.local` or `.dev.vars` (never committed). The owner enters them. They never go into code, logs, chat or a commit. A name that is missing stops the build with its exact name.
- **Setting up a service is the agent's job,** through its official MCP server, then its CLI or API, then the browser together with the owner. Say what you're about to do and why before you do it. Signing in, accepting terms, paying and secrets are the owner's (`site-services` skill).

Good: `git push origin staging`, then prove that `staging.<domain>` serves the new page
Bad: `cf deploy` to production from a laptop, a test booking left in a real calendar
