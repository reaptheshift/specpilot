# Dialogs, popovers and menus

| Need | Use | Page scroll |
|---|---|---|
| Something that must be dealt with first: a form, a confirmation, a large image, the phone menu | `<dialog>` with `showModal()` | Locked |
| Something small next to its button: a note, a language list, a share menu | the `popover` attribute with `popovertarget` | Stays free |
| More text in place | an accordion (`accordion.md`) | Stays free |
| A date picker, a combobox, a complex menu | a tested library (`SKILL.md`, **Build or borrow**) | As the library does |

## Rules

- **Everything that opens also animates, in and out**, with the tokens' `open` duration, unless the design says otherwise.
- Every dialog has a name (`aria-labelledby` its heading, or `aria-label`), a visible close button and closes on Escape. A tap outside closes it, except while a form in it holds typed text.
- Focus returns to the button that opened it, set by the script.
- A long dialog scrolls inside itself; on a phone it takes the full width.
- Never open one by itself on page load. No newsletter pop-ups unless the owner asks.
- What's inside is also reachable without it when it matters: a contact dialog has a contact page.

## Closing with an animation, everywhere

CSS alone animates a dialog's way in. On the way out Safari drops it from the screen at once (tested in WebKit, 2026-12-22), so one helper plays the transition first and closes after it. The phone menu uses it too.

```ts file=src/lib/dialog.ts
/** Closes a dialog after its CSS transition: `data-closing` is the closed look, and the dialog leaves when it's done. */
export function closeDialog(dialog: HTMLDialogElement): void {
  if (!dialog.open || dialog.hasAttribute('data-closing')) return;
  dialog.setAttribute('data-closing', '');
  void Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished)).then(() => {
    dialog.close();
    dialog.removeAttribute('data-closing');
  });
}

/** Opens it, and gives the focus back to the opener when it closes: Safari doesn't. Escape closes it with the animation. */
export function connectDialog(dialog: HTMLDialogElement, opener: HTMLElement): void {
  opener.addEventListener('click', () => {
    dialog.showModal();
    dialog.addEventListener('close', () => opener.focus(), { once: true });
  });
  dialog.oncancel = (event) => {
    event.preventDefault();
    closeDialog(dialog);
  };
}
```

## One set of styles for both

```astro file=src/components/composites/Dialog.astro
---
interface Props {
  id: string;
  title: string;
  closeLabel: string;
}

const { id, title, closeLabel } = Astro.props;
---

<dialog id={id} class="c-dialog" aria-labelledby={`${id}-title`} data-dialog>
  <div class="p-6">
    <div class="flex items-start justify-between gap-6">
      <h2 id={`${id}-title`} class="text-title">
        {title}
      </h2>
      <button type="button" class="-mt-2 -mr-2 flex size-11 flex-none items-center justify-center text-lead" aria-label={closeLabel} data-dialog-close>
        <span aria-hidden="true">×</span>
      </button>
    </div>
    <slot />
  </div>
</dialog>

<script>
  import './dialog.ts';
</script>

<style is:global>
  .c-dialog,
  .c-popover {
    border: 0;
    border-radius: var(--radius-card);
    background: var(--color-page);
    color: var(--color-ink);
    box-shadow: var(--shadow-raised);
    opacity: 0;
    translate: 0 0.75rem;
    transition:
      opacity var(--transition-duration-open) var(--ease-out-soft),
      translate var(--transition-duration-open) var(--ease-out-soft);
  }

  /* A closed popover stays laid out but hidden, so its way out animates in every browser, without a script. */
  .c-popover {
    display: block;
    visibility: hidden;
    z-index: 20;
    transition-property: opacity, translate, visibility;
  }

  .c-popover:popover-open {
    visibility: visible;
  }

  .c-dialog {
    width: min(100% - 2 * var(--spacing-gutter), 34rem);
    max-height: 85dvh;
    margin: auto;
    padding: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .c-dialog::backdrop {
    background: oklch(from var(--color-ink) l c h / 0);
    transition: background-color var(--transition-duration-open);
  }

  .c-dialog[open]:not([data-closing]),
  .c-popover:popover-open {
    opacity: 1;
    translate: 0 0;
  }

  .c-dialog[open]:not([data-closing])::backdrop {
    background: oklch(from var(--color-ink) l c h / 0.45);
  }

  @starting-style {
    .c-dialog[open]:not([data-closing]) {
      opacity: 0;
      translate: 0 0.75rem;
    }

    .c-dialog[open]:not([data-closing])::backdrop {
      background: oklch(from var(--color-ink) l c h / 0);
    }
  }
</style>
```

```ts file=src/components/composites/dialog.ts
import { closeDialog, connectDialog } from '@/lib/dialog';

// <button data-dialog-open="contact"> opens <dialog id="contact">.
for (const opener of document.querySelectorAll<HTMLButtonElement>('[data-dialog-open]')) {
  const dialog = document.getElementById(opener.dataset.dialogOpen ?? '');
  if (dialog instanceof HTMLDialogElement) connectDialog(dialog, opener);
}

for (const dialog of document.querySelectorAll<HTMLDialogElement>('[data-dialog]')) {
  dialog.addEventListener('click', (event) => {
    const target = event.target as Element;
    if (target.closest('[data-dialog-close]')) return closeDialog(dialog);
    // A tap outside closes it, unless someone has started typing in it.
    const typed = [...dialog.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].some((field) => field.value !== field.defaultValue);
    if (target === dialog && !typed) closeDialog(dialog);
  });
}
```

A popover needs no script: `<button popovertarget="languages">` and `<div id="languages" popover class="c-popover">`. Place it by its button with CSS anchor positioning where the browser has it, and let it sit centered where it doesn't.
