---
name: discovery-questions
description: Miksadev project discovery questionnaire. Defines the round-1 question bank by project type, the round-2 follow-up heuristics, the ★ recommendation rules, the one-message answer format, and how answers are saved. Load during /plan-project and /plan-milestone.
---

# Discovery questions

Discovery builds a shared understanding of the project before anything is planned. It runs in two rounds:

- **Round 1:** about 30 broad questions, adapted to the project type.
- **Round 2:** about 15 follow-ups generated from the gaps, contradictions and implications in round 1.

The counts are targets, not quotas. Never pad a round with questions whose answer is already known.

## The Miksadev rule for questions

Don't ask *what to build*. Ask *what doesn't work today* and *what must be true when the work is done*.

| Bad | Better |
|-----|--------|
| Which filter do you want? | What makes finding a product hard today, and who struggles with it most? |
| Should we put a button here? | When the shopper finishes this step, what must be true? |
| Can you tell me more? | Who uses this, what do they do today, and what should they see afterwards? |

If an answer changes scope, behavior or cost, write it down and resolve it before planning.

## Format: one message per round

Present all questions of a round in **one message**, as text (not AskUserQuestion, which fits only 4 questions per dialog). Every question has **4 lettered options**, short (≤ 8 words) and mutually exclusive, and **exactly one ★ recommended option** with a reason of a few words.

```markdown
# Discovery — Round 1 of 2 (30 questions)

**Project type:** Booking app for hair salons (from your description). If that's wrong, say so first.
**Already decided, not asked:** Next.js 16, Supabase, shadcn/ui, Tailwind 4, pnpm (from docs/constitution/Tech.md).

Reply with one line per question: `1: a`, `2: c`. Custom answer: `7: custom — <your words>`.
`accept` takes ★ for every question you don't answer. `accept` alone takes ★ for all.

---

## A. Project & business

**1. What is the main business goal?**
- (a) Sell products online ★ (your description)
- (b) Generate inquiries/leads
- (c) Inform and build the brand
- (d) Let users get a job done
```

When answers arrive: parse them, apply ★ where `accept` covers a question, ask again only about lines you couldn't parse, and save the round to disk (format below).

## Picking the ★ recommendation

In this order:
1. Already decided in `docs/constitution/Tech.md`, `docs/constitution/PRD.md`, `docs/constitution/DB.md` or the repo. In that case don't ask; list it under "Already decided".
2. Stated or clearly implied in the user's description.
3. Implied by earlier answers (round 2).
4. The usual Miksadev choice for this project type.
5. The safest option that is easy to reverse later.

If no option is clearly best, mark none and write `(no recommendation — please choose)`.

## Round 1: the default question bank (web projects)

### A. Project & business
1. **Project type?** marketing/content website · e-commerce store · web app / SaaS · internal tool / dashboard
2. **Main business goal?** sell online · generate leads · inform / brand · users get a job done
3. **Primary audience?** consumers (B2C) · businesses (B2B) · internal team · mixed
4. **What exists today?** nothing · brand identity only · site/app to replace · product to extend
5. **How is success measured?** sales / revenue · leads / sign-ups · traffic / engagement · time saved

### B. Users & access
6. **Accounts?** none, all public · optional · required · invite / admin-created only
7. **Roles?** single · user + admin · 3–5 roles · granular permissions
8. **Sign-in method?** email + password · magic link · social login · company SSO
9. **Who manages content and data day to day?** we do · non-technical client · technical client · editor team with roles

### C. Content & data
10. **Where does content live?** in code / Markdown · headless CMS · custom admin + database · existing platform via API
11. **Data store?** none · Postgres · SQLite / edge database · managed backend (e.g. Supabase)
12. **How many main items (products, posts, records) at launch?** < 100 · 100–1k · 1k–100k · > 100k
13. **Media?** a few images · many images · video · user uploads
14. **Languages?** one · two · three or more · includes right-to-left

### D. Interface & design
15. **Design source?** Figma provided · we design it · adapt a template · existing design system
16. **Rendering?** fully static · static + server where needed · fully server-rendered · single-page app
17. **Device priority?** mobile-first · desktop-first · both equally · desktop only
18. **Accessibility target?** WCAG 2.2 AA · WCAG 2.1 AA · basic only · not a priority yet
19. **Interaction level?** minimal · subtle animation · rich animation · app-like

### E. Integrations
20. **Payments?** none · cards via local provider · cards via Stripe / international · offline only (cash on delivery, bank transfer)
21. **Email?** none · transactional only · marketing only · both
22. **Search?** none · simple database search · dedicated search service · AI / semantic
23. **Analytics and tracking?** none · privacy-friendly · GA4 + consent banner · GA4 + ad pixels + consent
24. **Other systems to connect?** none · CRM · ERP / inventory / accounting · shipping / courier

### F. Launch, quality & constraints
25. **Hosting?** Vercel / Netlify · Cloudflare · own VPS · client's existing hosting
26. **Environments?** production only · production + preview per change · production + staging · all three
27. **Testing depth?** critical paths only · critical paths + logic unit tests · broad unit + end-to-end · verifier checks only
28. **Performance target?** Lighthouse mobile 90+ · Lighthouse 80+ · Core Web Vitals pass · not a priority
29. **Legal and compliance?** nothing special · privacy + cookie consent · privacy + consumer / e-commerce law · industry-specific
30. **Domain and launch?** new domain · new site on existing domain · migration with redirects · not decided
31. **SEO importance?** critical · important · basic · not relevant
32. **Process weight?** light: plain tasks, verify only risky ones (★ websites, landing pages, funnels) · full: objectives, every task verified (★ web apps, SaaS, stores with accounts or payments) · light now, full for later milestones with checkout or accounts · full everywhere
33. **Who provides credentials and accounts, and when?** all before M01 · per milestone, before it starts · client gives us access to their accounts · we create accounts, client pays

### Adapting per project type

Keep the six-category structure. Swap questions and note every swap at the top of `round-1.md`.

- **E-commerce:** replace 19 and 22 and add a **Store** category: catalog structure (flat / categories / nested / collections) · variants (none / size / size + color / configurable) · inventory (none / simple stock / per variant / synced from ERP) · checkout (guest / accounts / both / quote request) · shipping cost (flat / by weight / by zone / courier API) · discounts (none / codes / automatic / both) · invoices and receipts · returns.
- **Marketing website:** drop 7 and 8; add: number of pages · forms and where they go · blog / news · who edits after launch.
- **Web app / SaaS:** add: multi-tenancy (none / per org / per workspace) · billing model (free / flat / tiered / usage) · real-time needs · notifications (email / in-app / push) · onboarding flow.
- **Internal tool:** add: SSO provider · audit log · data import/export · offline needs.
- **API or mobile:** replace category D with API shape / versioning / rate limits, or app stores / native vs cross-platform / update strategy.

## Round 2: follow-ups

Read the description and round 1. Generate follow-ups that maximize information gain. Same format, same ★ rules. Typical triggers:

- **Card payments** → which provider, 3-D Secure, refunds, currency and payout.
- **A local market** (e.g. Serbia) → legal and fiscal obligations for online sales, required invoice/receipt data, prices with or without VAT.
- **Accounts + guest checkout** → can guests claim their orders later, and is an account created at checkout?
- **Non-technical admin** → editing workflow, preview before publishing, who can publish.
- **Headless CMS** → which one, content model, preview, image handling.
- **Multiple languages** → URL strategy (`/en/` vs domain), translated slugs, who translates, default language, script (Latin/Cyrillic).
- **Migration** → URL redirects, keeping SEO, importing existing data and users.
- **Shipping / courier** → rate rules, tracking numbers, label generation, pickup points.
- **Ads and analytics** → consent mode, which pixels, server-side events.
- **Many images** → image pipeline, CDN, who prepares photos and in what sizes.
- **Variants + inventory** → when stock is reserved (order vs payment), out-of-stock behavior, back-orders.
- **Email** → provider, sender domain, which notifications go to whom.
- **Contradictions** (e.g. "fully static" + "live stock") → ask the disambiguating question.

## What not to ask

- Implementation details the planner decides: file structure, naming, libraries within an agreed stack.
- Anything already decided in the docs or the repo.
- Questions where three of the four options are obviously wrong for this project.
- Yes/no questions. Always give 4 meaningful options.
- Dates, deadlines and estimates. Agents don't plan with them.

## Saving answers

Save `docs/discovery/round-1.md` and `docs/discovery/round-2.md`:

```markdown
# Discovery — Round 1

_Captured: <date>_ · _Project type: <type>_ · _Adaptations: <none | list>_
_Already decided (not asked): <list>_

## A. Project & business

**1. What is the main business goal?**
- (a) Sell products online ★ ← chosen
- (b) Generate inquiries/leads
- (c) Inform and build the brand
- (d) Let users get a job done
```

Custom answers go below the options as `← custom: <user's words>`. Never edit or "improve" an answer. If one is ambiguous, ask about it in round 2.
