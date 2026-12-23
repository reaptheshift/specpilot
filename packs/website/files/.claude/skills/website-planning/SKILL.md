---
name: website-planning
description: How /plan-project plans a website - Astro or Next.js, hosting (Cloudflare, Vercel or a server) by cost and speed, where data lives (D1 or Supabase), files or a cloud CMS, whether the client gets an admin dashboard, and the milestones of a website. Load in /plan-project from the shape step on, and in /plan-milestone for a website's Foundation and Launch.
---

# Planning a website

The owner describes a website; you recommend how it's built. Each choice below follows from their answers. Say it in one plain sentence with the reason, never as a list of technologies.

## 1. Astro or Next.js

| ★ Astro | ★ Next.js |
|---|---|
| People read it: company site, landing page, portfolio, blog, case studies, docs | People use it: accounts, a cart, a dashboard, pages that differ per visitor |
| Little happens on the page beyond menus, forms, animation | Many screens with shared state, or React-only libraries at the center |
| Speed and search matter most | The same team already has a Next.js product next to it |

- One form, a booking and a search don't make it an app: that's still Astro.
- Half and half: the website in Astro, the signed-in part as its own Next.js app at `app.<domain>`.
- Mostly signed-in screens: that isn't a website. Say so and offer the web app template (`discovery-questions` → `shape.md`).

## 2. Where it runs

| Case | ★ | Why | Cost |
|---|---|---|---|
| Astro, any size | **Cloudflare Workers** | Static files are served free and close to every visitor; client work is allowed on the free plan | $0; $5/month once the server side outgrows 100,000 requests a day <!-- verified: https://developers.cloudflare.com/workers/platform/pricing/, 2026-12-22 --> |
| Next.js, a client's small site | **Cloudflare Workers, the paid plan** | Same place as the Astro sites, in the client's account. Proven on staging in M01; when something the site needs doesn't work there, it moves to Vercel Pro | $5/month per account. Not the free plan: its 10 ms of processing per request is too tight for pages built on each visit <!-- verified: https://developers.cloudflare.com/workers/platform/limits/, 2026-12-22 --> |
| Next.js, a large site, or one that failed the test on Cloudflare | **Vercel Pro** | Made for Next.js, nothing to maintain | $20/month per developer <!-- verified: https://vercel.com/docs/plans/hobby, 2026-12-22 --> |
| Next.js, the owner's own non-commercial site | **Vercel Hobby** | Free | $0. **Its terms allow personal, non-commercial use only**: never a client's site <!-- verified: https://vercel.com/legal/terms, 2026-12-22 --> |
| Data must stay on the client's server, long background jobs, or a server they already pay for | A VPS with Docker | It does what the others can't | From about €17/month for a new one <!-- verified: https://www.hetzner.com/cloud/regular-performance/, 2026-12-22 -->, plus someone's time: updates, security, backups. Say who, before choosing it |

A small client who wants $0 and a site that works: Astro on Cloudflare. That's often the reason to choose Astro.

**One client, one account.** Never several clients' sites in one Vercel team or on one server by default: they share the bill, the limits and the outage.

## 3. Where data lives

**Everything a visitor sends is saved**, whatever the plan (`site-forms` skill).

| Site | ★ |
|---|---|
| No form, no input | No database |
| Forms, comments, a newsletter list | **Cloudflare D1**: free up to 5 GB, next to the site <!-- verified: https://developers.cloudflare.com/d1/platform/pricing/, 2026-12-22 --> |
| Accounts, roles, orders, realtime, files per user, several apps on the same data | **Supabase**: from $25/month in production. Free projects pause after a week without use, so they're for staging only <!-- verified: https://supabase.com/pricing, 2026-12-22 --> |
| Next.js on Vercel with only forms | Supabase or the Postgres in Vercel's marketplace |

## 4. Who changes the content

| Who edits | ★ |
|---|---|
| The owner, a developer | **Files in the repo** (Markdown, typed content files). They ask the agent for a change, look at staging, publish |
| A client who isn't technical | **A CMS with a login**, inside the admin dashboard (next) |
| An editorial team, many pages, several languages | The same, or a cloud CMS they already know. The site doesn't care which: content comes in through one file (`site-content` skill, `cms.md`) |

## 5. An admin dashboard?

- **The owner's own site: no.** Files, email and the analytics tools are enough.
- **A client's site: ★ yes.** One place to log in: content and pictures, messages from the forms, comments to approve and answer, the main numbers from analytics.

It's a **separate small Next.js app** in the same repository, at `admin.<domain>` (or the address the owner prefers), with its own milestone after the site's pages. The site never depends on it. What it's made of, what it costs and the lighter options: `site-admin` skill.

## 6. Selling something

| What they sell | ★ |
|---|---|
| One or a few things: a course, an e-book, a ticket, one product | The website, with the **payment provider's own page or link** for paying. No card number ever touches the site |
| Many products, stock, variants, delivery, customer accounts | A shop: Shopify or the web app template. Say so before planning pages (`discovery-questions` → `shape.md`) |

The questions are in round 1, **Selling**. What decides the most:

- **The provider they have wins.** Without one, start from the country the seller's business is in: Stripe doesn't take businesses from every country, Serbia included <!-- verified: https://stripe.com/global, 2026-12-22 -->. Check on the provider's own pages that it accepts the country and this kind of product, then what it can do of what they asked for (success address, cross-sell, upsell, codes, installments), before you promise any of it.
- **The success page thanks, it doesn't prove.** Anyone can open its address, and some buyers close the tab before it loads. The provider's **webhook**, with its signature checked, saves the purchase and starts the delivery. The page says what they bought and what happens next, is `noindex`, and has a sibling for a payment that was cancelled or failed.
- **Cross-sell and upsell** are pages and offers in the plan, not an extra for later: each has its own text, price, and a clear "no, thanks".
- **Test mode only,** on staging. One real purchase by hand at launch, then refunded.
- The purchase is the site's main number: one event, once per order.
- Price with tax, refund terms, who the seller is and the invoice: legal texts they provide.

## 7. Milestones

Light mode, unless there's checkout or accounts. A normal website is 4–6:

| | Milestone | What's in it |
|---|---|---|
| **M01** | **Foundation** | The design system from the design (or made from the owner's direction) with `/design-system` for the owner to approve; layouts, header, footer, 404; languages and the route table; the SEO base; staging deployed; end-to-end tests, link check and Unlighthouse running |
| **M02** | **The main pages** | Every section and page the visitor needs to act, with final content, in every language, with motion |
| **M03** | **Forms, booking, payments** | Saved, emailed, protected from spam, tested. Merge into M02 when it's one contact form |
| **M04** | **Blog, case studies** | When there are any |
| **M05** | **Admin dashboard** | For a client |
| **Last** | **Launch** | Share images and favicons final, analytics and Search Console, agent readiness, redirects from old addresses, every page 90+ in Unlighthouse, the launch checklist, the domain, the handoff |

- **Sections are built in parallel** once the design system is approved: one task per section or page, all from the same tokens and components. That's why M01 finishes before any section starts.
- **Shared files** (the route table, interface words, tokens) get their entries for every planned page in one early task, so parallel tasks don't meet in the same file.
- In M01, the design system and the layouts are **Verify: yes**: everything builds on them. So is every form and everything about money.
- `QA flows` for a website: arrive on a phone from a link or a search, find what's offered, act (send, book, call), change language, land on a wrong address.

## 8. What only the owner can provide

List these early, most take days: the domain's login, access to an old site and its analytics, brand files and font licenses, photos, final texts per language and who approves them, permission for client names and testimonials, legal texts, the Google account for Analytics and Search Console, the inbox that receives messages, the calendar for bookings, the payment provider's account, social media profiles.
