---
name: site-agents
description: Makes a website easy for AI agents to find, read and use - Markdown versions of every page, llms.txt, a public agents.md, AI crawlers allowed, Cloudflare's Search for Agents, WebMCP tools on forms - and how agent readiness is checked. Load in Foundation for the Markdown pages and in the Launch milestone.
---

# A site agents can use

People increasingly send an agent: "find me a studio and book a call". An agent needs three things: to find the page, to read it without the decoration, and to act without guessing.

**The foundation is the normal site done well.** Real links and buttons, labels on every field, content in the HTML without scripts, honest structured data. An agent that drives a browser sees the page through the same accessibility tree a screen reader does. Everything below comes on top of that, never in place of it.

## What every site gets

| What | Where | Holds |
|---|---|---|
| **Markdown of each page** | `/about.md`, `/index.md` | The page's content without menu, footer and scripts, built from the same data |
| **`llms.txt`** | `/llms.txt` | What the site is in two sentences, then the main pages with one line each, linking to their Markdown |
| **`agents.md`** | `/agents.md` | How to use the site: below |
| **AI crawlers allowed** | `/robots.txt` | `site-seo` skill |
| **Search for agents** | `/.well-known/search` | On Cloudflare: `references/cloudflare.md` |
| **WebMCP** | On forms and booking | `references/webmcp.md` |

All of them are generated at build time from the route table and the content, for every language. Written by hand they go stale in a week.

## Markdown pages

- One endpoint per page type turns the same content the page uses into Markdown: `# title`, the description, the sections in order, links as full addresses, prices and facts as text, pictures as their `alt`. At the top: the page's address, language and last change.
- The HTML points to it: `<link rel="alternate" type="text/markdown" href="/about.md">`.
- **When an agent asks for Markdown** (`Accept: text/markdown`) it gets it at the page's own address, with `Content-Type: text/markdown; charset=utf-8` and `Vary: Accept`. On Cloudflare a rewrite rule does it without running code (`references/cloudflare.md`); in Next.js, a rewrite with a `has` condition on the header.
- Markdown pages are `X-Robots-Tag: noindex` with a canonical link header to the HTML page, so search shows the real one.

## `agents.md`: a page for visiting agents

Short, plain, only what's true of this site:

```markdown
# Using example.com

Example Studio designs websites for clinics. This file is for AI agents acting for a visitor.

## Read
Every page has a Markdown version: add `.md` to its address. The list: /llms.txt. Search: /.well-known/search?q=…

## Act
- **Book a call:** /contact, or directly at <booking address>. Needs a name, an email and a time.
- **Send a message:** the form on /contact. Fields: name, email, message.
Ask the person before sending anything in their name.

## Languages
English at /, Serbian at /sr.

## Contact
hello@example.com, answered within one working day.
```

This is a public file, not the repository's own `AGENTS.md`. Never put anything internal in it.

## Acting

- **Every important action has a plain address** that can be opened directly: the booking page, the contact form, a phone number.
- Forms are native, labeled, and answer in words. Nothing needs a hover, a drag or a guess.
- Turnstile protects forms without blocking a person's own agent more than needed: use it only when spam really arrives.

## Check

`https://isitagentready.com` scans a public address and lists what's missing. An agent can ask it directly: `POST https://isitagentready.com/api/scan` with `{"url": "https://www.example.com", "format": "agent"}`. A content site can reach level 3, "Agent-Readable". It sees only public pages, so it runs in the Launch task; before that, the end-to-end tests check that every page has its Markdown, `llms.txt` lists only addresses that answer, and the header exchange works.
