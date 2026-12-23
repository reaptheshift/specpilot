# The design system

One file of values, a handful of primitives, one page that shows them. Lean on purpose: every token and variant is used by a real page. Built in M01, before any section.

## 1. Tokens: `src/styles/global.css`

Tailwind's own palette and scales are switched off, so `bg-blue-500` doesn't exist and lint reports it. Only the project's names do. The values below are an example. Replace every one with the design's or, without a design, with the ones chosen from the owner's answers (`no-design.md`); keep the names and the structure.

```css file=src/styles/global.css
@import 'tailwindcss';

/* Hover styles exist only for a mouse or trackpad. A tap never leaves an element stuck in its hover state. */
@custom-variant hover {
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      @slot;
    }
  }
}

@theme {
  --color-*: initial;
  --font-*: initial;
  --text-*: initial;
  --radius-*: initial;
  --shadow-*: initial;
  --ease-*: initial;
  --breakpoint-*: initial;

  /* Color: named by job, never by hue. Check the contrast of every text and background pair once, here. */
  --color-page: oklch(0.985 0.006 85);
  --color-surface: oklch(0.955 0.012 85);
  --color-ink: oklch(0.24 0.02 60);
  --color-ink-soft: oklch(0.44 0.02 60);
  --color-line: oklch(0.86 0.015 80);
  --color-accent: oklch(0.45 0.13 35);
  --color-accent-strong: oklch(0.38 0.12 35);
  --color-on-accent: oklch(0.985 0.006 85);
  --color-error: oklch(0.47 0.17 27);

  /* Type: two families, one scale. clamp(phone, fluid, desktop). */
  --font-display: var(--font-display-file, Georgia), serif;
  --font-body: var(--font-body-file, system-ui), sans-serif;
  --text-small: 1rem;
  --text-body: clamp(1.0625rem, 1.02rem + 0.2vw, 1.1875rem);
  --text-lead: clamp(1.1875rem, 1.1rem + 0.45vw, 1.4375rem);
  --text-title: clamp(1.375rem, 1.25rem + 0.6vw, 1.75rem);
  --text-heading: clamp(1.75rem, 1.4rem + 1.7vw, 2.75rem);
  --text-display: clamp(2.25rem, 1.6rem + 3.2vw, 4.25rem);

  /* Space: Tailwind's scale from one step, plus the two values every section shares. */
  --spacing: 0.25rem;
  --spacing-gutter: clamp(1rem, 0.5rem + 2.5vw, 2.5rem);
  --spacing-section: clamp(3.5rem, 2.5rem + 5vw, 7.5rem);
  --container-page: 75rem;
  --container-reading: 42rem;

  --radius-control: 0.625rem;
  --radius-card: 1.125rem;
  --shadow-raised: 0 1px 2px oklch(0.24 0.02 60 / 0.06), 0 12px 32px oklch(0.24 0.02 60 / 0.1);

  /* Motion: the only durations and easings on the site. */
  --ease-out-soft: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-in-soft: cubic-bezier(0.55, 0, 0.75, 0.2);
  --transition-duration-press: 90ms;
  --transition-duration-hover: 160ms;
  --transition-duration-open: 280ms;
  --transition-duration-reveal: 600ms;

  --breakpoint-sm: 40rem;
  --breakpoint-md: 48rem;
  --breakpoint-lg: 64rem;
  --breakpoint-xl: 80rem;
}

@layer base {
  :root {
    --header-height: 4.5rem;
    scroll-padding-top: calc(var(--header-height) + 1rem);
    scrollbar-gutter: stable;
  }

  /* The page behind an open menu or dialog never scrolls. */
  :root:has(dialog:modal) {
    overflow: hidden;
  }

  body {
    background: var(--color-page);
    color: var(--color-ink);
    font-family: var(--font-body);
    font-size: var(--text-body);
    line-height: 1.6;
    overflow-x: clip;
  }

  h1,
  h2,
  h3 {
    font-family: var(--font-display);
    line-height: 1.15;
    text-wrap: balance;
  }

  p {
    text-wrap: pretty;
  }

  /* Everything that reacts to a click shows it. */
  a[href],
  button,
  select,
  summary,
  label[for],
  [role='button'],
  input:is([type='checkbox'], [type='radio'], [type='submit'], [type='button'], [type='file'], [type='range']) {
    cursor: pointer;
  }

  :is(button, input, select, textarea):disabled,
  [aria-disabled='true'] {
    cursor: not-allowed;
  }

  :focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 3px;
  }

  @media (prefers-reduced-motion: no-preference) {
    :root {
      scroll-behavior: smooth;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }
}

/* The page's column: every section's content sits in one. */
@utility wrap {
  width: 100%;
  max-width: calc(var(--container-page) + 2 * var(--spacing-gutter));
  margin-inline: auto;
  padding-inline: var(--spacing-gutter);
}
```

**Variants need the token names too.** The helper that merges classes doesn't know the project's text sizes: without this file it reads `text-lead` as a color and silently drops `text-on-accent` next to it. Import `tv` from here, never from the package, and add a name here whenever a text size, radius or shadow is added.

```ts file=src/lib/variants.ts
import { createTV } from 'tailwind-variants/config';

export const tv = createTV({
  twMergeConfig: {
    extend: {
      theme: {
        text: ['small', 'body', 'lead', 'title', 'heading', 'display'],
        radius: ['control', 'card'],
        shadow: ['raised'],
        spacing: ['gutter', 'section'],
      },
    },
  },
});
```

- **Nothing is smaller than 16 px,** `text-small` included: the UI check fails on it. A legal line can be marked `data-ui-check="allow-small"`.
- **Names say the job** (`ink`, `accent`, `surface`), so a rebrand changes values and no component.
- **No `clamp()`, hex, `rgb()` or font name anywhere else.** A computed value reaches CSS as a custom property: `style={{'--i': index}}`.
- **CSS of its own.** When utilities can't say it (a grid trick, a pseudo-element, `@starting-style`), a component writes plain CSS in its own `<style>` block, using the tokens. Those classes start with `c-`, so lint tells them from a typo.
- **A dark theme** only when the design has one: the same names with other values.
- **Fonts** are self-hosted, two families at most, with the character sets the languages need (č ć ž š đ need Latin Extended). Astro: its Fonts API, with `cssVariable: '--font-body-file'`. Next.js: `next/font`, with `variable: '--font-body-file'`.

## 2. Primitives: `src/components/ui/`

Start with what the pages need: `Button`, `Section` (tone, spacing, the `wrap` container), `Heading`, `Text`, `Icon`, `Tag`. Each takes a few props (`variant`, `tone`, `size`, `class`), written with `tv` from `src/lib/variants.ts`, and has every state designed: rest, hover, focus, pressed, disabled. Then the composites the design repeats: `Card`, `Accordion`, `Field`.

## 3. The page that shows it: `/design-system`

One route, `noindex`, left out of the sitemap and of production builds. It shows every color with its name and contrast, the type scale, spacing, every primitive in every state, and the motion values. The owner approves this page before the first section is built, and the UI check runs on it like on any page.

## 4. Record it

Tech.md § 3 gets a short table: the token groups, the primitives with their props, the breakpoints, the fonts and where their licenses are. AGENTS.md → Project-specific notes → **Design reference** points at `global.css` and `/design-system`.

## When a page needs something new

1. Look again: a token or variant that is close enough is the answer most of the time.
2. If the design truly has it, add it to the design system first (the token, the variant, the example on `/design-system`), in its own small task or as the first step of this one. Then use it.
3. If the design doesn't have it, it isn't built. Note it in the report's out-of-scope list.
