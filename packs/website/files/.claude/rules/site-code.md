---
description: How a website's code is written - static first, a script only where needed, strict TypeScript, light pages, docs before memory
paths:
  - "**/src/**"
  - "**/*.config.*"
---

# Site code

- **Static first.** Every page is built ahead of time. Something runs on the server only when it must: a form, a search, a signed-in area.
- **HTML, then CSS, then a script.** A script does what the first two can't, loads after the content, and lives next to its component.
- **Astro:** no React by default. An island only for real state that a short script would make hard to follow, with the lightest directive that works (`client:visible`, then `client:idle`).
- **Next.js:** Server Components by default. `"use client"` on the smallest piece that needs it, never on a section or a page.
- **TypeScript strict,** no `any`, no `@ts-ignore`. Every component has a `Props` type.
- **Scripts find elements by `data-*`,** starting from the component's root, and handle several on one page. With view transitions they clean up after themselves.
- **Pictures** go through the framework, as AVIF and WebP, with real `sizes`. Only the first screen's main image loads eagerly.
- **Third-party scripts** load after consent, in production only, and each one is in Tech.md § 4 with its reason.
- **A new dependency** has to earn its weight: say in the report what it adds to the page and why HTML and CSS weren't enough.
- **Look it up.** Check the framework's own docs for this version before using its images, fonts, routing, languages or caching.

**The budget, on a phone:** the main content visible within 2.5 s, a reaction within 200 ms, layout shift under 0.1, and Lighthouse 90 or more in every category with 100 as the goal. A change that breaks it isn't done.

Good: a CSS-only accordion with a 1 KB script for the button's state
Bad: a React island for a menu toggle
