---
description: Where a website's files live - seven levels from tokens to pages, imports only go down, a component's folder depends on its size, features are the exception
---

# Folder structure

| Level | Folder | Holds | May import |
|---|---|---|---|
| 1 | `src/styles/` | The tokens, in one file | nothing |
| 2 | `src/components/ui/` | One small piece: button, heading, icon | tokens, `lib` |
| 3 | `src/components/composites/` | Pieces put together: card, accordion, dialog | `ui` |
| 4 | `src/components/sections/` | One full-width band of a page: hero, FAQ | `composites`, `ui` |
| 5 | `src/components/global/` | On every page: header, footer, cookie banner | `composites`, `ui` |
| 6 | `src/layouts/` | The page's frame: `<head>`, header, `main`, footer | `global`, `seo` |
| 7 | `src/pages/` (Next.js: `src/app/`) | One address: load the content, pick the layout, list the sections | all of the above, features |

Beside them: `src/content/` (texts), `src/i18n/` (languages, routes), `src/seo/`, `src/server/` (database, email), `src/lib/` (small helpers), `src/assets/` (pictures, fonts, icons).

- **Imports go down, never up or sideways.** Lint checks it. An error means the file is in the wrong folder: move it, never the rule.
- **Size decides the folder, not the page that uses it.** No `components/home/`.
- **A section never imports a section.** What two sections share is a composite.
- **A feature** (`src/features/<name>/`) is only for something with its own UI **and** its own server logic: a contact form, booking, comments. Agree on its name with the owner. Features never import each other.
- **Components never touch the server.** Pages and features do.
- **A new layout** only when the structure changes (an article with a side column). Otherwise a prop.

Good: `src/components/composites/Accordion.astro`, used by `sections/Faq.astro`
Bad: `src/components/services/ServicesFaqAccordion.astro`

## Names

Astro: `PascalCase.astro` for components and layouts, kebab-case for everything else. Next.js: kebab-case files, PascalCase exports. A name says what it is (`TestimonialCard`), not where it is (`HomeCard`) or how it looks (`BlueCard`).
