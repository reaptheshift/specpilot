# Motion recipes

## Appearing on scroll

Mark a block with `data-reveal`. The script hides only what is still below the first screen, so nothing the visitor already sees ever disappears, and with scripts off everything stays visible.

```ts file=src/lib/reveal.ts
// Blocks marked data-reveal rise in when they scroll into view, once.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

if (!reduced.matches) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.removeAttribute('data-waiting');
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -10% 0px' },
  );
  for (const block of document.querySelectorAll<HTMLElement>('[data-reveal]')) {
    if (block.getBoundingClientRect().top < window.innerHeight) continue;
    block.setAttribute('data-waiting', '');
    observer.observe(block);
  }
}
```

```css append=src/styles/global.css
@layer components {
  [data-reveal] {
    transition:
      opacity var(--transition-duration-reveal) var(--ease-out-soft),
      translate var(--transition-duration-reveal) var(--ease-out-soft);
    transition-delay: calc(var(--i, 0) * 70ms);
  }

  [data-reveal][data-waiting] {
    opacity: 0;
    translate: 0 1.5rem;
  }

  @media print {
    [data-reveal][data-waiting] {
      opacity: 1;
      translate: 0 0;
    }
  }
}

@media (prefers-reduced-motion: no-preference) {
  @view-transition {
    navigation: auto;
  }
}
```

Load it once, in the base layout. A row of cards comes in one after another with `style={{'--i': index}}`: keep it under five steps.

Watch the elements, never positions measured at load: an accordion that opens above moves everything below it.

## An image uncovered

```css
[data-reveal='image'] {
  clip-path: inset(0);
  transition: clip-path 900ms var(--ease-out-soft);
}
[data-reveal='image'][data-waiting] {
  clip-path: inset(0 0 100% 0);
}
```

An element hidden completely by `clip-path` still counts as in view, so the observer works.

## Words arriving one by one

Split the phrase at build time, in the component, not in the browser: the visitor gets finished HTML.

```astro
<h1 aria-label={title}>
  {title.split(' ').map((word, i) => (
    <span aria-hidden="true" class="word" style={{ '--i': i }}>{word}&nbsp;</span>
  ))}
</h1>
```

Animate `translate` with a CSS keyframe and a delay of `calc(var(--i) * 60ms)`. On the first screen don't start from `opacity: 0`: the browser counts the heading as painted late.

## GSAP

`pnpm add gsap`, imported in the component's own script, with the plugins it needs (`ScrollTrigger`, `SplitText`). Wrap everything in `gsap.matchMedia()` so it runs only with `(prefers-reduced-motion: no-preference)` and is undone when that changes. In Next.js use `useGSAP()` from `@gsap/react`, which cleans up when the component goes away. Set the start state in the script, never in the HTML or CSS: if the script doesn't run, the content is there.
