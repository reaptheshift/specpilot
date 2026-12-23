---
description: Build only from the design system - no invented colors, sizes, spacing, shadows, components or variants
---

# Only the design system

The design system is `src/styles/global.css` (tokens) and `src/components/ui/`, shown on `/design-system`. It exists before the first section does (`site-design` skill).

- **Never invent a value:** no color, font, size, spacing, radius, shadow, duration or breakpoint that isn't a token.
- **Never invent a component or a variant.** Look in `ui/` and `composites/` first; most of the time what you need is there with another prop.
- **Every section is built the same way:** `Section` for the band and its spacing, `Heading` and `Text` for type, composites inside. A section never sets its own page width or vertical padding.
- **Utilities first.** Plain CSS, in the component's own `<style>` block, for what utilities can't say (a grid trick, a pseudo-element, a keyframe), still with the tokens. Its classes start with `c-`.
- **No inline styles,** except a computed value passed as a custom property.

Good: `<Section tone="surface"><Heading level={2}>…</Heading></Section>`
Bad: `<div class="py-[90px] bg-[#f4efe6]"><h2 class="text-[42px]">…</h2></div>`

## When something is missing

1. Use the closest thing that exists. It's right more often than not.
2. The design really has it: add it to the design system first (token or variant, and its example on `/design-system`), then use it.
3. The design doesn't have it: don't build it. Write it in the report.

Tasks running side by side never edit the design system at the same time: a new token or variant is its own small task, and the tasks that need it depend on it.
