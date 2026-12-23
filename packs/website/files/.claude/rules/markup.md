---
description: Semantic, accessible HTML on every page - landmarks, headings, names for controls, images, forms, keyboard
paths:
  - "**/src/**/*.astro"
  - "**/src/**/*.tsx"
  - "**/src/**/*.mdx"
---

# Markup

- **Landmarks:** a skip link, then `<header>` with `<nav aria-label>`, one `<main id="main">` around the page's sections, `<footer>`. Articles and case studies are an `<article>`, with an `<aside>` for the table of contents or related reading (`site-components` skill, `page-types.md`).
- **Sections** are `<section aria-labelledby>` with their own heading. A box that only needs styling is a `<div>`.
- **One `<h1>`,** then no skipped levels. A heading's look is a prop, not its level.
- **The right element:** `<a href>` goes somewhere, `<button type="button">` does something, a list is a `<ul>`, a date is a `<time>`, an address an `<address>`, a comparison a `<table>`.
- **HTML before scripts:** `<dialog>`, `popover`, `<details>`, native validation, `<input type="date">`.
- **Every control has a name.** Its visible text is the name. An icon without text gets an `aria-label`. Never put an `aria-label` over visible text: it replaces what people see.
- **Every image has `alt`** in the page's language, saying what it shows and why it's here. Decoration gets `alt=""`. `width` and `height` are always set.
- **State is in the markup:** `aria-expanded`, `aria-current="page"`, `aria-invalid`, `aria-describedby` for an error.
- **Everything works with the keyboard,** in the order it's read, with a focus ring you can see.
- **Targets are at least 44 px,** text has contrast 4.5:1 (3:1 from 24 px), nothing is said by color alone.
- `lang` on `<html>`, and on a phrase in another language.

Good: `<button type="button" aria-label={t.close}><Icon name="x" /></button>`
Bad: `<div class="close" onclick="…">×</div>`

The target is WCAG 2.2 AA. The UI check fails on serious problems.
