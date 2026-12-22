# Page types

Every page: one `<header>`, one `<main id="main">`, one `<footer>`, and a skip link as the first thing in the body.

```html
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header>…<nav aria-label="Main">…</nav></header>
  <main id="main">
    <section aria-labelledby="work-title"><h2 id="work-title">…</h2>…</section>
  </main>
  <footer>…</footer>
</body>
```

## Landing, home and offer pages

`main` holds a list of sections, each a full-width band with one job and its own heading. The usual order: the promise and the main action, proof, what they get, how it works, the offer, questions, the last call. Cut any section whose job you can't say in one sentence.

## Articles and case studies

```html
<main id="main">
  <article>
    <header><h1>…</h1><p>By … · <time datetime="2026-12-22">…</time></p></header>
    <aside aria-label="On this page">…table of contents…</aside>
    <div class="prose">…</div>
    <footer>…author, related…</footer>
  </article>
</main>
```

- A reading column of 60–75 characters, body text at least 18 px.
- The table of contents sits beside the text (`aside`, sticky) from the `lg` breakpoint; on a phone it's a closed accordion above the text. It's built from the headings.
- **A case study tells:** the client and the problem, what was done and why, the result in numbers the client confirmed, a quote, the next step. Nothing invented.
- `Article` or `BlogPosting` markup with the author and both dates.
- **Comments**, when the owner wants them: saved as pending, shown after approval in the admin (`site-forms`, `site-admin` skills).

## 404

Part of the first version, designed like any other page:

- The site's header and footer, a short human line in the site's voice, and **one clear button away** (home, or the page people most likely wanted), plus two or three useful links. A small illustration or animation fits here.
- It answers with status **404**, not 200, and is `noindex`.
- **One per language**, found from the address: a visitor lost under `/sr/` reads Serbian. Astro writes `src/pages/404.astro` to `/404.html`, where static hosts look for it, but `src/pages/sr/404.astro` to `/sr/404/index.html`, where they don't. Name it `src/pages/sr/404.html.astro` and it lands at `/sr/404.html` (tested with Astro 7.5, 2026-12-22). In Next.js, `not-found.tsx` inside the language's segment.

## Legal pages

Privacy policy, and terms when something is sold: in every language, linked from the footer, the forms and the consent banner. The owner provides or approves the text. An agent may draft it from what the site really collects, and says it's a draft that needs their (or a lawyer's) approval.
