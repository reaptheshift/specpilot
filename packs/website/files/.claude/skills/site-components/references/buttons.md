# Buttons and links

- **A link goes somewhere, a button does something.** `<a href>` for a page, an anchor, a phone number or a file; `<button type="button">` for everything that happens on the page. Never a `<div>`, never `<a href="#">`. One can look like the other; the element follows the job.
- **Every control has a name that says what happens.** Visible text is that name: "Book a call", not "Click here". Only an icon without text gets an `aria-label`. Don't put an `aria-label` on a control that already has text: it replaces what people see, and voice control stops finding it.
- **The pointer cursor is on everything that can be clicked** (the base styles do it).
- **Hover exists only for a mouse or trackpad** (the `hover` variant in `global.css`). On touch, the pressed state answers instead. Nothing important shows only on hover.
- **Timings come from the tokens:** about 90 ms for the press, 160 ms for hover, with the soft ease-out. Animate `transform`, `opacity` and color only.
- **When the design has no hover states, design them**: one idea for the whole site (a darker fill, an arrow that moves 4 px, a soft sheen on the main button), used the same way everywhere. Restraint reads as quality.
- At least 44 px high. One primary button per section.
- A button that sends something says so while it works ("Sending…"), keeps its width and can't be pressed twice.
- A link that opens a new tab says so in its name. Only links to other sites do, and only when leaving would lose the visitor's work.

```astro file=src/components/ui/Button.astro
---
import type { HTMLAttributes } from 'astro/types';
import type { VariantProps } from 'tailwind-variants';
import { tv } from '@/lib/variants';

const button = tv({
  base: [
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-6 text-center font-body',
    'transition-[background-color,color,border-color,translate] duration-hover ease-out-soft',
    'active:translate-y-px active:duration-press',
    'disabled:opacity-60 aria-disabled:opacity-60',
  ],
  variants: {
    variant: {
      primary: 'bg-accent text-on-accent hover:bg-accent-strong active:bg-accent-strong',
      secondary: 'border border-ink text-ink hover:bg-ink hover:text-page active:bg-ink active:text-page',
      quiet: 'px-0 text-accent underline decoration-1 underline-offset-4 hover:text-accent-strong hover:decoration-2',
    },
    size: { md: '', lg: 'min-h-13 px-8 text-lead' },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});

type Props = VariantProps<typeof button> & { class?: string } & (
    ({ href: string } & Omit<HTMLAttributes<'a'>, 'href' | 'class'>) | ({ href?: undefined } & Omit<HTMLAttributes<'button'>, 'class'>)
  );

const { variant, size, class: className, ...rest } = Astro.props;
const classes = button({ variant, size, class: className });
---

{rest.href !== undefined ? (
  <a class={classes} {...rest}>
    <slot />
  </a>
) : (
  <button type="button" class={classes} {...rest}>
    <slot />
  </button>
)}
```

In Next.js the same variants go in `button.tsx` (shadcn's, restyled with the tokens, when the project has shadcn).
