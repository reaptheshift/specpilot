# Accordion and FAQ

`Accordion` is a composite. `Faq` is the section that feeds it, and the `FAQPage` markup is built from the same items (`site-seo` skill).

## Rules

- **CSS animates both opening and closing**, with the grid trick: a row that goes from `0fr` to `1fr`. The script only flips `aria-expanded`.
- A `<button>` inside a heading, not `<details>`: Safari jumps when a `<details>` closes, and Chromium doesn't animate the grid inside it (tested in Chromium and WebKit, 2026-12-22).
- The whole row is the button, at least 44 px high, with an icon that turns.
- Answers are always in the HTML, so search engines, AI agents and find-in-page read them. **With scripts off, every answer is open**: the closed state sits inside `@media (scripting: enabled)`.
- Several can be open at once. One at a time only when the design asks for it.
- Never put prices, terms or anything needed to decide only in a closed answer.
- Fewer than about four questions: show them open, without an accordion.
- **Content:** real questions in the customer's words, the answer in the first sentence.

## Astro

```astro file=src/components/composites/Accordion.astro
---
interface Props {
  items: { question: string; answer: string }[];
  /** The heading level of the questions, one below the section's own heading. */
  level?: 'h3' | 'h4';
  id: string;
}

const { items, level: Heading = 'h3', id } = Astro.props;
---

<div class="divide-y divide-line border-y border-line" data-accordion>
  {items.map((item, index) => (
    <div>
      <Heading class="text-title">
        <button
          type="button"
          class="group flex min-h-14 w-full items-center justify-between gap-6 py-4 text-left transition-colors duration-hover hover:text-accent"
          aria-expanded="false"
          aria-controls={`${id}-${index}`}
          id={`${id}-${index}-button`}
          data-accordion-button
        >
          <span>{item.question}</span>
          <span aria-hidden="true" class="c-plus" />
        </button>
      </Heading>
      <div class="c-panel" id={`${id}-${index}`} role="region" aria-labelledby={`${id}-${index}-button`}>
        <div>
          <p class="max-w-reading pb-6 text-ink-soft">{item.answer}</p>
        </div>
      </div>
    </div>
  ))}
</div>

<script>
  import './accordion.ts';
</script>

<style>
  .c-panel {
    display: grid;
    grid-template-rows: 1fr;
    transition:
      grid-template-rows var(--transition-duration-open) var(--ease-out-soft),
      visibility var(--transition-duration-open);
  }

  .c-panel > div {
    min-height: 0;
    overflow: hidden;
  }

  /* visibility keeps a closed answer out of the tab order and away from screen readers. */
  @media (scripting: enabled) {
    div:has(> :is(h3, h4) > [aria-expanded='false']) > .c-panel {
      grid-template-rows: 0fr;
      visibility: hidden;
    }
  }

  .c-plus {
    position: relative;
    flex: none;
    width: 1rem;
    height: 1rem;
  }

  .c-plus::before,
  .c-plus::after {
    content: '';
    position: absolute;
    inset: 50% 0 auto;
    height: 2px;
    margin-top: -1px;
    background: currentColor;
    transition: rotate var(--transition-duration-open) var(--ease-out-soft);
  }

  [aria-expanded='false'] .c-plus::after {
    rotate: 90deg;
  }
</style>
```

```ts file=src/components/composites/accordion.ts
// CSS animates the panel; this only says which one is open. Every accordion on the page works on its own.
for (const accordion of document.querySelectorAll<HTMLElement>('[data-accordion]')) {
  const buttons = accordion.querySelectorAll<HTMLButtonElement>('[data-accordion-button]');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
    });
  }
}
```

## Next.js

The same markup and CSS in a small `'use client'` component with one `useState` per item, or shadcn's Accordion when the project already uses shadcn: restyle it with the tokens and keep the rules above.

## Test

Open and close each item with a click and with the keyboard (Enter, Space); the panel's height passes through values in between, both ways; a closed answer can't be reached with Tab; with JavaScript off, every answer is readable; in the longest language and at 320 px nothing is cut.
