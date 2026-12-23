---
description: How interactive elements behave - pointer cursor, hover only for a mouse, animated open and close, scroll lock, reduced motion
paths:
  - "**/src/**/*.astro"
  - "**/src/**/*.tsx"
  - "**/src/**/*.css"
  - "**/src/components/**/*.ts"
---

# Interaction

Tested code for each of these: `site-components` and `site-motion` skills. Start from it.

- **Pointer cursor** on everything that can be clicked. The base styles do it; don't override it.
- **Hover exists only for a mouse or trackpad.** Use the `hover:` variant (`global.css` limits it to a fine pointer) or `@media (hover: hover) and (pointer: fine)`. On touch the pressed state answers. Nothing important shows only on hover.
- **Every button and link reacts** to hover, focus and press. When the design has no states, design one idea for the whole site and use it everywhere.
- **Everything that opens also closes with an animation,** unless the design or the owner says otherwise: accordion, menu, dialog, popover, banner. An element that vanishes in one frame is a bug.
- **An accordion opens with CSS:** `grid-template-rows` from `0fr` to `1fr`. No measured heights.
- **The header** sticks to the top, hides on the way down and comes back on the way up. It never hides while the menu is open or focus is inside it.
- **The page behind an open menu or dialog doesn't scroll.** Popovers and accordions leave the scroll alone.
- **Escape closes** what is open, and focus returns to the control that opened it.
- **Timings come from the tokens.** Closing is faster than opening. Animate `transform`, `opacity` and color.
- **Reduced motion:** nothing moves, everything is still there.
- **With scripts off or failed,** every text is readable, every link works, every form can be sent.

Good: `class="hover:bg-accent-strong duration-hover"`
Bad: `onmouseenter`, `hover` styles outside the variant, `transition: all 0.5s`, `display: none` with no exit
