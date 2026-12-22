---
name: site-admin
description: The admin dashboard a client gets with their website - when it's worth building, what it holds (content, pictures, form messages, comments, key analytics), Payload in its own small Next.js app at admin.<domain>, sign-in and protection, publishing through staging, and adding integrations later. Load when planning or building a client's admin.
---

# The admin dashboard

For a **client's** site. The owner's own site doesn't need one (`website-planning` skill, § 5).

**One address, one login, four jobs:**

1. **Content:** pages' texts and pictures, posts, case studies, settings, in every language.
2. **Messages:** everything sent through the forms, with a status (new, read, answered, spam), notes, search, export. Answering opens an email.
3. **Comments,** when the site has them: approve, answer, delete.
4. **Numbers:** visits, messages, where people came from, the most read pages. Four or five figures from Analytics with the change since last month, not a copy of Analytics. No ads reports: those stay in the ad tools.

## What it's made of ★

**A separate small Next.js app** in `admin/` (`project-setup` skill, `layouts.md`), at `admin.<domain>`, built on **Payload**: an open-source CMS that lives inside a Next.js app and brings the login, roles, drafts, versions, languages, picture sizes, live preview and an admin interface. <!-- verified: https://payloadcms.com/docs, 2026-12-22 -->

**Don't build a CMS yourself.** Editors, drafts, versions, permissions and uploads take months to get right. Your work is what's special to this client: their content model, the messages, the numbers.

| | ★ | When something else |
|---|---|---|
| **Database** | The one the site uses: D1 on Cloudflare, Postgres on Supabase | — |
| **Files** | R2 on Cloudflare, or Supabase Storage | — |
| **Host** | With the site. Payload has a template for Cloudflare with D1 and R2; expect the $5 Workers plan, since an admin is too heavy for the free one's limits. **Try the build and one page on the real plan before promising a price** | Vercel, when the site is there |
| **All of it** | Payload | Only messages to manage: a few pages of our own behind Access, no CMS. An Astro site on Cloudflare: **EmDash**, when the owner asks for it (below) |

## EmDash, when the owner asks for it

An open-source CMS inside the Astro site itself: no second app, editing on the page, a Serbian (Latin) admin, drafts, languages, an MCP server. Stable since autumn 2026 and still young, so Payload stays the ★ until a trial on the owner's own site went well. <!-- verified: https://github.com/emdash-cms/emdash, 2026-12-22 --> It changes some of this template's rules, so say it in the plan:

- **Pages come from the server and are cached** (`output: "server"`), or are built ahead and need a rebuild after each edit. Unlighthouse decides, on the real host. <!-- verified: https://docs.emdashcms.com/concepts/architecture/, 2026-12-22 -->
- **The admin is at `/_emdash/admin`** on the site's address, not at `admin.<domain>`. The default language has no prefix in its address, or the admin answers 404. <!-- verified: https://docs.emdashcms.com/guides/internationalization/, 2026-12-22 -->
- **Content has no staging:** a draft, a preview link, then live. Code still goes through `staging`.
- **On Cloudflare, with only EmDash's own plugins.** Isolated plugins need the $5 plan. <!-- verified: https://docs.emdashcms.com/deployment/plugin-sandbox/, 2026-12-22 -->
- Set it up on the production address: passkeys belong to the address they were made on.
- Read its security advisories and update before launch, then at every `/site-checkup`. Its JSON backup can't be restored by itself: use the database's own backup. <!-- verified: https://docs.emdashcms.com/guides/backups/, 2026-12-22 -->

## The site never depends on it

- The website saves messages and comments to **its own tables** and works when the admin is down. The admin reads and updates them.
- Content is read when the site is **built** (`site-content` skill, `cms.md`). A visitor's page never waits for the CMS.
- Two owners per table is how data breaks: `docs/constitution/DB.md` says for each table who creates it, who writes to it, whose migrations change it.

## Who gets in

- **Two locks.** Cloudflare Access in front of the whole address (their email, a one-time code), then Payload's own login. Without Cloudflare, the login has two-factor sign-in.
- No public sign-up. The first administrator is created by the owner, others are invited. Roles: **administrator** and **editor**.
- Sessions end, login attempts are limited, cookies are `HttpOnly`, `Secure`, `SameSite`. Every server action checks the role again.
- `noindex`, closed `robots.txt`, not linked from the site. Its own error reports without personal data.
- Staging has its own admin (`staging-admin.<domain>`), its own data. Never a copy of real messages.
- This milestone's sign-in and permission tasks are **Verify: yes**.

## Pictures

The client uploads one large original. The admin keeps it and makes the sizes in AVIF and WebP by itself. It refuses what isn't a picture, warns below 1,600 px, asks for `alt` in each language, and lets them set the point that stays visible when cropped.

## Publishing

Save a draft → see it on staging or in the preview → **Publish** → the site rebuilds and is live in minutes, with the state shown ("Publishing… Live"). Older versions can be brought back.

## Growing later

Each integration is its own small folder in the admin, with a page and a server part, added without touching the others: a content assistant that writes drafts (never publishes by itself), a newsletter, invoices, a bot. Plan the place for them, build none until it's asked for.

## Handoff

A short guide in the client's language with pictures (`site-content` skill, `cms.md`), 30 minutes together doing three real changes, and who to call.
