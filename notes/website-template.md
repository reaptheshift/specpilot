# Notes: the website template

Working notes (2026-12-22). Not shipped. The template is built in `packs/website/`; this file keeps where it came from, what was decided and what isn't proven yet.

**Source:** `website-blueprint.zip` in the repo root (gitignored): a rulebook, a process, a launch checklist and an Astro + Cloudflare starter. The rules were taken over and shortened; the starter was not.

## Decided

| | |
|---|---|
| **No starter app** | The owner's decision. Setup makes an empty project (framework, checks, settings) after the plan is approved; every page and component is built by tasks. `create-loxper setup` refuses with a website project |
| **Astro or Next.js** | One template, chosen in planning from the conversation (`website-planning` skill) |
| **Styling** | Tailwind with tokens, custom CSS where it's needed. The blueprint's starter used custom CSS only |
| **Branches** | Work happens on `staging` (`staging.<domain>`); `main` is what's live and only the owner merges into it |
| **Data** | Every form is saved, then emailed. D1 for forms, Supabase for accounts and more |
| **Admin** | Clients get one, the owner's own site doesn't. A small Next.js app on Payload, not a CMS of our own |
| **No design** | Always possible. No taste rules in the template: only the behavior rules the owner gave, the same as with a design |
| **Hosting** | Astro: Cloudflare. A client's small Next.js site: Cloudflare for $5 a month, Vercel Pro when that fails or the site is large. A VPS only for a reason |
| **Selling** | One or a few products, on the payment provider's page. The provider follows the seller's country (Stripe doesn't take Serbian businesses). A real shop isn't a website |
| **After launch** | `/site-checkup`, monthly, with a report for the client |
| **Design quality** | The core's list applies to websites too for now; the owner will change it a lot |
| **Component rules** | The part the blueprint didn't have: `site-components` (navbar, accordion, overlays, forms, media…) and `site-motion` |

**Where Loxper wins over the blueprint:** 44 px touch targets, its own sizes for the UI check, feature names from the plan.

**Faults in the blueprint's starter the rules prevent:** no phone menu (the page scrolled sideways with six links), a contact form that put the message in the address when its script failed, small touch targets, a hero hidden until a script ran.

## How the code in the skills stays true

Code blocks in the skills carry `file=<path>` (or `append=<path>`). `test/website-recipes.test.mjs` takes them out of the Markdown, builds a real Astro site and a real Next.js site, and runs their type check, lint, format check, build and unit tests, then tries the menu, accordion, dialog, hover and contact form in a browser. A recipe changed in the Markdown is tested as changed.

This exists because the first hover recipe compiled to nothing, and a check that only looked for hover on touch screens passed.

## Not proven yet

1. **A real `/plan-project` on a website idea**, from the first message to an approved plan. The tests cover the CLI and the recipes, not the conversation. Try one small site (Astro, one form, two languages) before the release.
2. **Next.js on Cloudflare** (OpenNext): the default for small client sites, without a tested recipe yet.
3. **Live services:** a deploy to Cloudflare and to Vercel, the GitHub workflow on GitHub, Google Analytics and Search Console setup by the agent, a Cal.com test booking.
4. **The admin:** Payload on Cloudflare with D1 and R2 hasn't been built here. The $5 Workers plan is an estimate until it runs.
5. **`/site-checkup`** on a live site. The two parts that could do harm were tried: Unlighthouse isn't counted as visits, the end-to-end tests refuse to write to production.
6. **Firefox and real phones.** The recipes were tried in Chromium and WebKit.

## Later

- The editor where a client changes the site itself, and the EmDash trial that comes before it: `notes/website-admin.md`.
