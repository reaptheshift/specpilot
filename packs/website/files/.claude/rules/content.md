---
description: Where a website's words live - never in components, every language at once, nothing invented, one route table
paths:
  - "**/src/**"
---

# Content

- **No visible text in a component.** Interface words (menu, buttons, form labels, errors) live in `src/i18n/ui/<language>.ts`; a page's words in one content file per page and language; repeated things (posts, case studies, people) in a collection or the CMS.
- **Every text has a schema** (Zod). A missing field or translation fails the build, not the visitor.
- **Every language has its own address:** the default at `/about`, the others under their code, `/sr/o-nama`. Never show one language's text under another's address. A page that isn't translated yet has no address in that language.
- **Everything is translated:** titles, descriptions, `alt`, `aria-label`, errors, emails, the sitemap, structured data, share images, the 404.
- **One route table** (`src/i18n/routes.ts`) knows every page in every language. The menu, the language switch, `hreflang` and the sitemap read it. No address is typed anywhere else.
- **A text change is made in every language in the same change,** and the layout is checked with the longest one.
- **Never invent facts:** no made-up testimonials, numbers, clients, prices or credentials. Missing content is a prerequisite, or a marked `TODO` that the launch check refuses.
- **Dates, numbers and prices** go through `Intl` with the page's language.

Good: `<Button href={path('contact', lang)}>{page.cta}</Button>`
Bad: `<a href="/contact">Contact us</a>`

Details: `site-content` skill.
