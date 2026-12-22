---
name: site-motion
description: How a website moves - which animations to add by default, CSS first and GSAP only for what CSS can't do, scroll reveals, letters and images appearing, page transitions, timings, reduced motion, and how the owner reviews it. Load for any task that adds or changes animation, hover or open/close behavior on a website.
---

# Site motion

A site that moves a little feels finished. A site that moves a lot feels slow. The default is **a few good animations, added without being asked, then shown to the owner for their opinion**.

## What the owner decided

`docs/discovery/` says how much motion they want (round 1 asks): **none**, **subtle** ★ or **expressive**. With none, only state changes animate (hover, press, open and close). Nothing recorded: subtle.

## The default set (subtle)

| Where | What |
|---|---|
| Hover and press | From the tokens, on every control (`site-components` skill, `buttons.md`) |
| Everything that opens and closes | Animates both ways: accordion, menu, dialog, popover |
| First screen | One entrance, under a second in total. The main heading and image are visible from the first paint: they may slide a little, they never start invisible |
| Sections further down | A short rise and fade as each block scrolls in, once |
| Between pages | A quick cross-fade, native CSS |

**Expressive** adds one or two signature moments that fit the brand: a headline whose words arrive one by one, an image uncovered by a mask, a scene tied to the scroll. One per page, not one per section.

## CSS first

| Need | Use |
|---|---|
| Hover, press, open, close | `transition` with the tokens |
| Something appears from `display: none` | `@starting-style`, and the closing helper for dialogs (`dialogs.md`) |
| Height from nothing to its content | The grid trick (`accordion.md`) |
| Appears on scroll | `data-reveal` with a small observer (`references/recipes.md`) |
| Page to page | `@view-transition { navigation: auto; }` |
| Timelines with several steps, pinned scenes, scroll-scrubbed video, text split into letters, paths drawn and morphed | **GSAP**, loaded only on the page that uses it |

GSAP weighs about 30 KB compressed with its plugins on a test site: it has to earn its place. Say in the implementation report why CSS wasn't enough.

## Rules

- Animate `transform` (`translate`, `scale`, `rotate`), `opacity`, `clip-path` and color. Never `top`, `width`, `margin`; `grid-template-rows` only for small panels.
- Durations and easings come from the tokens. In: slow down at the end. Out: shorter than in.
- **Content never depends on motion.** With scripts off or failed, everything is visible. Nothing waits for an animation to become readable or clickable.
- **`prefers-reduced-motion`**: nothing moves, everything is there. The base styles handle CSS; every script checks it too.
- Nothing loops forever next to text. Anything that moves for more than five seconds can be paused.
- Text split into letters keeps the whole phrase for screen readers: the phrase in an `aria-label` or a visually hidden copy, the pieces `aria-hidden`.
- Delays under 0.3 s outside the first screen: people scroll fast. Test with a fast scroll on a phone size, not only at load.
- The performance budget holds with the animation on (`site-testing` skill).

## Show it

When the motion task is done, say in the report what moves and where, in one line each, for the owner's tour: "I animated these. Tell me what's too much, too little or missing." Their answer becomes a rule in `.claude/rules/project/` when it applies to the whole site.
