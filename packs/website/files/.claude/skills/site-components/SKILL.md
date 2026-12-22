---
name: site-components
description: How to build a website's components - navbar and phone menu, accordion and FAQ, dialogs and popovers, buttons and links, sections (hero, cards, testimonials, pricing, footer), page types (article, case study, 404, legal), images and video - with tested code for the hard ones, and when to borrow a library. Load for every task that builds or changes website UI.
---

# Site components

Find the reference for what you're building and read it before writing markup. The code in the references is tested in Chromium and WebKit: start from it, then dress it in the project's design system.

| Building | Read |
|---|---|
| Header, navigation, hamburger, phone menu | `references/navbar.md` |
| Accordion, FAQ, anything that expands | `references/accordion.md` |
| Dialog, popover, dropdown | `references/dialogs.md` |
| Button, link, hover and press | `references/buttons.md` |
| Hero, cards, testimonials, pricing, gallery, footer, pictures, video | `references/sections.md` |
| Page structure, article, case study, 404, legal pages | `references/page-types.md` |
| Forms, booking | `site-forms` skill |
| Anything that moves | `site-motion` skill |

## Every component

1. **Where it goes** depends on its size, never on the page that uses it (`folder-structure` rule).
2. **Only the design system** (`design-system` rule): tokens, primitives, their variants.
3. **HTML first, then CSS, then a script.** Before writing a script, name what HTML and CSS can't do here.
4. **All of its states:** rest, hover, focus, pressed, disabled, and loading, empty, error and success where they can happen.
5. **Content from outside:** every visible word, `alt` and `aria-label` comes in as a prop, in the page's language.
6. **Holds up** with the longest language, one item and many, no picture, 320 px, and text zoomed to 200%.
7. **Several on one page** work on their own. Scripts find their elements by `data-*`, starting from each component's root, never by styling classes.
8. **Few props, the same names everywhere:** `variant`, `tone`, `size`, `class`. When switches start to pile up, it's two components.

## Build or borrow

| Need | Astro | Next.js |
|---|---|---|
| Accordion, dialog, popover, menu, tabs, carousel | Build it: the references | The same HTML and CSS, or shadcn's when the project has it |
| Date picker or calendar | Cally (web components, no framework) | shadcn's Calendar |
| Combobox, date range, sortable table, rich editor | One React island with Radix or shadcn, `client:visible` | Radix or shadcn |
| Icons | SVG files in `src/assets/icons/`, one family | The same, or lucide |
| Complex animation | GSAP (`site-motion` skill) | GSAP |

Borrow when getting the keyboard, focus and screen reader behavior right would take longer than the component is worth. Check that it's maintained, what it weighs and its license, and restyle it with the tokens. Record a new library in Tech.md § 1.

An island in Astro is for real state that a short script would make hard to follow. It gets the lightest directive that works: `client:visible`, then `client:idle`, and `client:load` only on the first screen.
