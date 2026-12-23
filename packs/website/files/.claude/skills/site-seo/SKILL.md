---
name: site-seo
description: Everything search engines, AI answers and shared links read - titles and descriptions, canonical and hreflang, sitemap and robots, structured data, share images, favicons, redirects - from one place, in every language, and how each is checked. Load for tasks that add a page or touch the head, structured data, share images or favicons.
---

# Search, answers and sharing

A page that is fast, says plainly what it's about and marks up what it says is what Google, AI answers and people all want. There's no separate trick for AI: `site-agents` adds the parts agents use.

| Building | Read |
|---|---|
| Structured data, and how to verify it | `references/schema.md` |
| Share images (Open Graph) | `references/share-images.md` |
| Favicons and the app icon | `references/favicons.md` |

## One place writes the `<head>`

`src/seo/Seo.astro` (Next.js: one `buildMetadata()` in `src/seo/`). Every page passes `title`, `description`, `image` and its route; nothing else writes a meta tag. It resolves each value in this order: what the page says, what the content entry says, the site's default (never for title and description: **a page without them fails the build**).

It writes: `title`, `description`, canonical, `hreflang` for every language, `robots`, Open Graph and Twitter tags with the image's size and `alt`, `og:locale` and its alternates, the structured data, the link to the Markdown version (`site-agents` skill), theme color and icons.

## Titles and descriptions

Written from the finished page, in its language, never before the copy exists.

- **Title:** what the page is, in the words people search, up to about 60 characters. The brand at the end when it fits. Different on every page.
- **Description:** what they'll find and why it's worth the click, 120–155 characters, with one concrete fact. Not a copy of the first paragraph.
- One `<h1>` that says the same thing as the title in other words.
- An address in words, in the page's language, that never changes. If it must, the old one redirects.

## Generated, never by hand

- **`/sitemap.xml`**: every indexable page in every language with its alternates and the real date of the last change. Not in it: drafts, unlisted, `noindex`, the thank-you pages, the 404, `/design-system`.
- **`/robots.txt`**: production allows everyone, AI crawlers included (GPTBot, OAI-SearchBot, ClaudeBot, Claude-SearchBot, PerplexityBot, Google-Extended…), unless the owner decided otherwise, says `Content-Signal: search=yes, ai-input=yes, ai-train=yes` with the owner's choice for each, and links the sitemap. Staging disallows everything. On Cloudflare, turn off the managed `robots.txt`: it replaces yours.
- Only production is indexed. Staging is locked, `noindex` and closed.

## Redirects

- **One host.** `www` or not, decided once; the other answers 301 at the host's edge, with `http` too.
- **Moving a site:** every old address from its sitemap, analytics and Search Console gets a 301 to the page that replaces it, never all to the home page. A test walks the list.

## Local businesses

Name, address and phone are identical on the site, in the structured data and in the Google Business Profile. The profile is the owner's to claim; the agent prepares what goes in it.

## Checked by

| What | How |
|---|---|
| Title, description, canonical, `hreflang` both ways, one `h1`, `alt` on every image | An end-to-end test that walks the route table (`site-testing` skill) |
| Every category, every page | Unlighthouse: 90 or more, 100 as the goal |
| Structured data | `references/schema.md` |
| Share images | Look at each one, and at the preview of one page per type |
| No broken link, no redirect inside the site | `pnpm test:links` |
