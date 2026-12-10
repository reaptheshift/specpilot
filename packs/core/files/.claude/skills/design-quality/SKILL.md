---
name: design-quality
description: Miksadev design rules for client UI - how to avoid the generated "AI design" look (edge accent bars, borders everywhere, lazy gradients, default fonts, oversized type) and what to do instead. Load in the implementer and rework agent for every UI task, and in verifiers when judging UI.
---

# Design quality

Generated pages have a recognizable look, and the client's audience recognizes it too. It costs trust. These rules come from client feedback on a first build that "looked AI-made"; the fix took a whole redesign task. Follow them from the first build instead.

The project's own design reference (Figma, a brand guide, screenshots in the task) always wins over these rules. Where the reference is silent, these apply.

## Don't

- **Edge accent bars:** no colored bar on the left or top edge of cards, callouts or list items.
- **Borders everywhere:** no border on every box. Separate with spacing and background contrast; use a border only where it carries meaning (an input, a table, a selected state).
- **Lazy gradients:** no purple/blue or generic diagonal gradients, no gradient text, no gradient "blob" buttons.
- **Icon-in-a-circle grids** and emoji as decoration. No identical three-card rows repeated down the page.
- **Default fonts:** not Inter, Roboto, Poppins, Open Sans, Montserrat or the framework default, unless the brand uses one.
- **Oversized type:** headings that fill a phone screen; everything bold; every section centered.
- **Glassmorphism, glow and "✨" highlights** by default.
- **Stock filler:** abstract 3D shapes, generic illustrations, or placeholder imagery where the real product could be.

## Do

- **A modest type scale.** Body 16–18 px, headings clearly larger but not dominant on a 360 px screen. Real hierarchy from size, weight and spacing together, not from bold alone. Form inputs stay ≥ 16 px (no iOS zoom).
- **A distinctive font pairing** that fits the brand: a refined serif or a characterful grotesk for headings, a highly readable text face for body. Self-host it, keep the character sets the language needs (for example Latin Extended for č ć ž š đ), and keep the weight count small.
- **A small palette with purpose:** a base, a text color (warm near-black often reads better than pure black), one accent taken from the brand or the product, a soft section background, a muted line color. Check contrast: accent text on white ≥ 4.5:1, or use a deeper shade of the accent for small text.
- **One memorable detail on the primary button**: a pressed state, a subtle sheen or edge light, an arrow that moves. Solid, tactile, ≥ 44 px tall. The secondary button matches its language.
- **The real product in the hero**: the ebook, the app screen, the physical product, the person. Make it the visual anchor, and on phones keep the promise and the primary action on the first screen.
- **Asymmetry and rhythm:** vary section layouts; align to a grid; let some sections breathe.
- **Motion with restraint:** one or two meaningful animations (entry of the hero product, a state change), all off with `prefers-reduced-motion`.

## How to apply

1. Before writing markup for a new page or a visual pass, search the web for current writing on "AI design slop" or tells of AI-generated web design (sources from the last two years), and list in the implementation report the rules you follow, with links.
2. Put every color, font and spacing value in the project's design tokens, not in components.
3. Check the result in the UI check screenshots at the phone and desktop sizes, and compare it against this list before handing over.
4. If the task's design reference conflicts with a rule here, follow the reference and note it in the report.
