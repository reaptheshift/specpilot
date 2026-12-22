# Sections and what they need

Each section takes its content as props, has a tone, and works with one item and with many. **How it looks is the design's business.** This table only says how it works and what it must hold.

| Section | Rules |
|---|---|
| **Hero** | The promise in the customer's words, one main action, the real product, place or person as the picture. On a phone the promise and the action are on the first screen. Its image is the largest thing on the page: load it eagerly with high priority, and only that one. |
| **Logos** | Real clients, with permission. `alt` is the company's name. A moving strip can be paused and stops with reduced motion. |
| **Cards** | A real `<ul>`. The link is on the title and stretched over the card, so the card is one target with a short name. Same height in a row, whatever the text length. |
| **Testimonials** | Real people, their words untouched, name and role, a photo when there is one. `<figure>`, `<blockquote>`, `<figcaption>`. |
| **Pricing** | Price, what's included, for whom, what happens next. The recommended plan is marked in words, not only color. A comparison is a real `<table>`. |
| **FAQ** | `accordion.md` |
| **Gallery, carousel** | CSS scroll snap: it swipes by itself on a phone and scrolls by keyboard. Buttons are an extra. No autoplay. |
| **Tabs** | Only for parallel content of the same kind. The arrow keys move between tabs. |
| **Contact** | A form (`site-forms` skill) with the phone, email and address as real links (`tel:`, `mailto:`, a map link). |
| **Call to action** | One sentence, one button, the same main action as the hero. |
| **Footer** | Every main page, the legal pages, contact, social links (`rel="me"`), languages, **Cookie settings** when there's a consent banner, and the year. |
| **Cookie banner** | Small, at the bottom, doesn't cover the page or lock the scroll. **Accept** and **Decline** look equally important (`site-services` skill, `tracking.md`). |

## Pictures, video and maps

- **Pictures** go through the framework: Astro's `<Picture formats={['avif', 'webp']}>`, Next.js `<Image>` with `images.formats` set to AVIF and WebP. Real `widths` and `sizes`, always a width and height. Everything below the first screen loads lazily.
- **`alt` says what the picture shows and why it's here**, in the page's language. Decoration gets `alt=""`. Never "image of".
- **Short silent loop** (under about 10 s): a file of its own, muted, `playsinline`, with a poster, under about 2 MB, paused off screen and with reduced motion.
- **Real video** goes to a streaming service, so each visitor gets the right quality:

  | Use | When |
  |---|---|
  | **YouTube** | It should be found there too, and its branding is fine. Free |
  | **Mux** | It belongs to the site: your own player, no other brand, signed links for private films. Paid by use, with 100,000 free delivery minutes a month <!-- verified: https://www.mux.com/pricing, 2026-12-22 --> |
  | **Vimeo** | The client already pays for it, or needs its review and privacy tools |

  Show a poster with a play button and load the player only when it's pressed. Captions in the page's language, and `VideoObject` markup.
- **Maps**: a picture that links to the map app. The live map loads only when someone asks for it.
