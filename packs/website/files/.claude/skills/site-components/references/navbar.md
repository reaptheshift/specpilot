# Navbar and phone menu

`SiteHeader` is a global component: the layout places it, never a page.

## Rules

**Behavior**
- **It follows the page.** `position: sticky`, not `fixed`: it keeps its own space, so nothing jumps and no page needs a top padding. Over a full-bleed hero, pull the hero up under it with a negative margin.
- **It hides when scrolling down and comes back when scrolling up.** It never hides near the top of the page, while the keyboard focus is inside it, or while the menu is open. With reduced motion it simply stays.
- Anchors land below it: `scroll-padding-top` in the base styles.
- A sticky element stops working inside an ancestor with `overflow: hidden` or `auto`: use `overflow-x: clip` on the body.

**Links**
- One list feeds the header, the phone menu and the footer: the route table, with each language's own addresses and labels.
- At most about six links and one main action. The current page has `aria-current="page"`.
- A dropdown is a `<button aria-expanded>` that opens by click and keyboard. Hover may open it too, never only hover. No `role="menu"`: that's for application menus.

**When it becomes a hamburger**
- **When the links stop fitting, not at a habitual width.** Render the header in the longest language, find the width where the logo, every link and the action still sit on one line with at least 24 px between them, and use the first breakpoint above it (`lg` below; change it to what you measured).
- It never wraps to a second row, at any width, in any language, or with the text zoomed to 200%.

**The phone menu**
- A `<dialog>` opened with `showModal()`: the browser keeps the focus inside, Escape closes it, and everything behind it is out of reach.
- **The page behind doesn't scroll** (`:root:has(dialog:modal)` in the base styles), and a long menu scrolls inside itself.
- It closes on Escape, on the close button, on a tap outside, on following a link, and when the window grows past the breakpoint.
- Focus goes back to the hamburger. Set it yourself: Safari doesn't (tested in WebKit, 2026-12-22).
- Targets are at least 44×44 px.
- The footer lists every link too, so the site can be walked with scripts off.

## Astro

```astro file=src/components/global/SiteHeader.astro
---
interface Props {
  links: { href: string; label: string }[];
  action: { href: string; label: string };
  labels: { home: string; nav: string; open: string; close: string };
  homeHref: string;
  siteName: string;
}

const { links, action, labels, homeHref, siteName } = Astro.props;
const isCurrent = (href: string) => (Astro.url.pathname.replace(/\/$/, '') || '/') === (href.replace(/\/$/, '') || '/');
---

<header class="c-header sticky top-0 z-10 border-b border-line bg-page" data-site-header>
  <div class="wrap flex h-(--header-height) items-center justify-between gap-6">
    <a href={homeHref} class="flex min-h-11 items-center font-display text-title" aria-label={labels.home}>
      {siteName}
    </a>

    <nav class="hidden items-center gap-8 lg:flex" aria-label={labels.nav}>
      <ul class="flex items-center gap-8">
        {links.map((link) => (
          <li>
            <a
              href={link.href}
              aria-current={isCurrent(link.href) ? 'page' : undefined}
              class="flex min-h-11 items-center whitespace-nowrap underline-offset-8 transition-colors duration-hover hover:text-accent aria-[current=page]:underline"
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
      <a
        href={action.href}
        class="flex min-h-11 items-center whitespace-nowrap rounded-control bg-accent px-5 text-on-accent transition-colors duration-hover hover:bg-accent-strong"
      >
        {action.label}
      </a>
    </nav>

    <button type="button" class="-mr-2 flex size-11 items-center justify-center lg:hidden" aria-label={labels.open} aria-haspopup="dialog" data-menu-open>
      <span aria-hidden="true" class="c-bars"></span>
    </button>
  </div>

  <dialog class="c-menu" aria-label={labels.nav} data-menu>
    <div class="flex min-h-full flex-col px-gutter pb-8">
      <div class="flex h-(--header-height) flex-none items-center justify-end">
        <button type="button" class="-mr-2 flex size-11 items-center justify-center" aria-label={labels.close} data-menu-close>
          <span aria-hidden="true" class="c-cross"></span>
        </button>
      </div>
      <nav aria-label={labels.nav}>
        <ul class="flex flex-col">
          {links.map((link) => (
            <li>
              <a
                href={link.href}
                aria-current={isCurrent(link.href) ? 'page' : undefined}
                class="flex min-h-14 items-center border-b border-line text-title aria-[current=page]:text-accent"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <a href={action.href} class="mt-8 flex min-h-14 items-center justify-center rounded-control bg-accent px-6 text-on-accent">
          {action.label}
        </a>
      </nav>
    </div>
  </dialog>
</header>

<script>
  import './site-header.ts';
</script>

<style>
  .c-header {
    transition: translate var(--transition-duration-open) var(--ease-out-soft);
  }

  @media (prefers-reduced-motion: no-preference) {
    .c-header[data-away] {
      translate: 0 -100%;
    }
  }

  .c-menu {
    position: fixed;
    inset: 0 0 0 auto;
    width: min(100%, 26rem);
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    background: var(--color-page);
    color: var(--color-ink);
    translate: 100% 0;
    transition: translate var(--transition-duration-open) var(--ease-in-soft);
  }

  .c-menu::backdrop {
    background: oklch(from var(--color-ink) l c h / 0);
    transition: background-color var(--transition-duration-open);
  }

  .c-menu[open]:not([data-closing]) {
    translate: 0 0;
    transition-timing-function: var(--ease-out-soft);
  }

  .c-menu[open]:not([data-closing])::backdrop {
    background: oklch(from var(--color-ink) l c h / 0.45);
  }

  @starting-style {
    .c-menu[open]:not([data-closing]) {
      translate: 100% 0;
    }

    .c-menu[open]:not([data-closing])::backdrop {
      background: oklch(from var(--color-ink) l c h / 0);
    }
  }

  .c-bars,
  .c-cross {
    position: relative;
    width: 1.5rem;
    height: 1rem;
  }

  .c-bars::before,
  .c-bars::after,
  .c-cross::before,
  .c-cross::after {
    content: '';
    position: absolute;
    inset-inline: 0;
    height: 2px;
    background: currentColor;
  }

  .c-bars::before {
    top: 0.1875rem;
  }

  .c-bars::after {
    bottom: 0.1875rem;
  }

  .c-cross::before,
  .c-cross::after {
    top: calc(50% - 1px);
    rotate: 45deg;
  }

  .c-cross::after {
    rotate: -45deg;
  }
</style>
```

```ts file=src/components/global/site-header.ts
import { closeDialog, connectDialog } from '@/lib/dialog';

const header = document.querySelector<HTMLElement>('[data-site-header]');
const menu = header?.querySelector<HTMLDialogElement>('[data-menu]');
const openButton = header?.querySelector<HTMLButtonElement>('[data-menu-open]');

if (header && menu && openButton) {
  // Hide on the way down, show on the way up. Small movements (a resting thumb) don't count.
  const threshold = 8;
  let last = window.scrollY;
  const onScroll = () => {
    const y = Math.max(0, window.scrollY);
    if (Math.abs(y - last) < threshold) return;
    const away = y > last && y > header.offsetHeight && !menu.open && !header.matches(':focus-within');
    header.toggleAttribute('data-away', away);
    last = y;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  header.addEventListener('focusin', () => header.removeAttribute('data-away'));

  connectDialog(menu, openButton);
  menu.addEventListener('click', (event) => {
    const target = event.target as Element;
    // A tap on the dialog element itself is a tap on its backdrop.
    if (target === menu || target.closest('a, [data-menu-close]')) closeDialog(menu);
  });

  // The window grew past the breakpoint: the hamburger is gone, so the menu goes too.
  new ResizeObserver(() => {
    if (menu.open && openButton.offsetParent === null) menu.close();
  }).observe(document.documentElement);
}
```

The menu opens and closes through `src/lib/dialog.ts` (`dialogs.md`). `focusin` brings the header back when someone tabs into it. The language switch goes in both places, header and menu, as links to the same page in the other languages.

## Next.js

`site-header.tsx` stays a Server Component that renders the links. The hide-on-scroll and the dialog live in one small `'use client'` component that takes the links as children. shadcn's Sheet is fine for the phone menu when the project already has shadcn: check that it keeps the rules above, the scroll lock and the focus included.

## Test

- 320, 360, 390, 768, the breakpoint, one pixel below it, 1024 and 1440 px, in every language: one row, no horizontal scroll.
- Scroll down: gone. Scroll up: back. Tab into it while it's gone: back.
- Open the menu, try to scroll the page: it doesn't move. Close it each of the five ways; the page scrolls again and the focus is on the hamburger.
- On a real iPhone and a real Android phone, in the owner's check: the page behind stays still under a moving finger.
