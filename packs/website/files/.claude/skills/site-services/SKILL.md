---
name: site-services
description: Setting up a website's outside services with the agent doing the work - who does what, GitHub and the staging branch, hosting on Cloudflare or Vercel, domains, the lock on staging, email, Google Analytics, Search Console, Clarity, PostHog, Meta Pixel and cookie consent. Load in the Prepare step, in Foundation for staging, and in Launch.
---

# Services

**You set things up; the owner signs in, accepts terms, pays and holds the secrets.** Before each service, say in two or three plain sentences what it is, why this site needs it, what you'll do and what you need from them. Afterwards say what changed and how to undo it.

## How to reach a service

Try in this order, and write the way that worked into Tech.md § 4:

1. The vendor's **official MCP server** (`project-setup` skill, `mcp.md`).
2. Its **CLI**: `cf`, `vercel`, `gh`, `supabase`.
3. Its **API**, with a key limited to this one site.
4. **The browser, together:** the owner is signed in, you guide or click with them. Never type a password for them.
5. **A guide** they follow alone (`prerequisites` skill, **Guides**).

## Rules

- **Accounts belong to the client,** in their name and on their card. You're invited. Never build a client's site on your own account "for now".
- **Secrets never pass through the chat.** The owner puts them where they belong: the host's settings, GitHub's environment secrets, `.dev.vars` or `.env.local`.
- The smallest rights that work, separate for staging and production, with the expiry date in `docs/plan/PREREQUISITES.md`.
- **Read before you write.** List the DNS records, settings or tags that exist, keep a copy in the report, then change. Mail records (MX, SPF, DKIM, DMARC) are the ones that hurt.
- **Production changes ask first,** every time, with what will change.

## What a site usually needs

| Service | For | When | Read |
|---|---|---|---|
| GitHub | Code, checks, deploys | Setup | `references/hosting.md` |
| Cloudflare or Vercel | Hosting | Foundation | `references/hosting.md` |
| The domain | The address, email records | **Start now** | `references/hosting.md` |
| Postmark or Resend | Email from forms | With the first form | `site-forms` skill |
| **Google Search Console** | Being found | Launch, **always** | `references/google.md` |
| **Google Analytics 4** | Visits, conversions | Launch, **always** | `references/google.md`, `references/tracking.md` |
| Clarity, PostHog, Meta Pixel | Recordings, product questions, ads | Only when someone will look at them | `references/tracking.md` |
| Cal.com | Booking | With booking | `site-forms` skill, `booking.md` |
| YouTube, Mux, Vimeo | Video | With the first video | `site-components` skill, `sections.md` |
| Google Business Profile | A local business on the map | Launch | The owner claims it, you prepare the texts and photos |

Every service is a script on the page, a monthly cost or someone's work. Leave out what nobody will use.
