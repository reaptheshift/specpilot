# Notes: a website editor for clients

An idea to discuss, from the owner (2026-12-22): "maybe this could be a separate project". Nothing here is built. Not shipped.

## The idea

The client opens their website in the admin, changes what they see, checks it, and publishes it. The flow Webflow has:

```
edit (picture, text, translation) → preview → publish to staging → publish to production
```

- **Pictures:** swap one, see it cropped as the site will show it. AVIF and WebP and all sizes are made automatically.
- **Text:** click it on the page and type.
- **Translations:** the same page side by side in two languages, with what's missing or out of date marked.
- **Not in it:** layout, colors, new kinds of sections. The design system stays with the developer, so a client can't break the site.

## What the website template does today

Payload in a small Next.js app at `admin.<domain>`: forms for content and pictures, drafts, versions, live preview, staging then production (`site-admin` skill). That covers the flow, but editing happens in forms next to the preview, not on the page.

## Why a separate project

- It would serve every site made with the template, not one client. Building it inside a client's site means building it again each time.
- It needs its own upgrades: a fix has to reach all clients.
- Editing on the page needs the site to say which text comes from where. That's a contract between the site and the editor, worth designing once.

## Ways to do it

| | What it means | Cost |
|---|---|---|
| **A. Payload, plus our own additions** ★ | A shared package: our content model, translation view, publish buttons, messages, numbers. Each client's admin installs it and upgrades it | Weeks, in steps, each useful by itself |
| **B. A CMS that already edits on the page** | Sanity's visual editing, or EmDash for Astro on Cloudflare | Days per site. Their look and their limits |
| **C. Our own editor from scratch** | Everything ours | Months, and then maintaining a CMS |

★ A, because the client's admin is on Payload already, and it can grow from there. Try B on one site first: if clients are happy with it, A may not be needed.

## What the site needs from day one

The template already does these, so nothing has to be rebuilt later:

- No visible text inside components; every text has one home (`content` rule).
- Content comes in through one file, whatever the CMS (`site-content` skill, `cms.md`).
- The site is built from saved content, so publishing is a rebuild, and going back is an older version.

## Also from the same conversation

- **An assistant for content** in the admin or as its own tool at an address like `toolbox.<domain>`: writes drafts for the blog, never publishes by itself.
- **Integrations** the client turns on: newsletter, invoices, a bot. Each one its own folder in the admin.
- **Ads reports:** left out on purpose. They stay in the ad tools.

## First: try EmDash on one of the owner's own sites

Decided 2026-12-22. EmDash (the CMS inside Astro, by Cloudflare, stable since September 2026) already edits on the page, has a Serbian (Latin) admin and runs on Cloudflare. It may make this project unnecessary. Until the trial, the template keeps Payload as the default.

**The trial answers four questions:**

1. Can someone who isn't technical change a text and a picture without help?
2. Is the Serbian admin complete, or half in English?
3. Do pages still score 90 or more in Unlighthouse, on Cloudflare's free plan?
4. Does installing one new version break anything?

**All four good:** EmDash becomes the default for small client sites in Astro; Payload stays for Next.js and for admins with many features of their own.

**Known before starting:** young, a new version about every two weeks; ten security advisories published on December 7, 2026, five of them High, mostly about plugins and hosting outside Cloudflare (check that they're fixed in the version used); content goes from draft to live, without staging; pages come from the server with a cache instead of being static files.

Sources: [repository](https://github.com/emdash-cms/emdash) · [advisories](https://github.com/emdash-cms/emdash/security/advisories) · [architecture](https://docs.emdashcms.com/concepts/architecture/) · [admin languages](https://github.com/emdash-cms/emdash/blob/main/packages/admin/src/locales/locales.ts) · [version 1.0](https://blog.cloudflare.com/emdash-cms-plugin-registry/)

## To decide

1. Do clients pay for it monthly, or is it part of the website's price? This decides whether one shared service or a copy per client makes sense.
2. Who is it for first: your own clients, or everyone who uses Loxper?
3. Is editing on the page worth it, or are forms with a live preview enough? Ask two clients.
