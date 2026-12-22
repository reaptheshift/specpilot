# Share images

What people see when a link is shared. **Every page has its own, in every language.**

## The look: ask the owner

In M01 or M02, after the design system is approved, make **3–5 real variants** for the home page and one article, with their words and pictures: for example type only, type beside the picture, a full picture with a short line, the signature detail large. Show them at full size and at 250 px wide, the size of a chat preview. The owner picks one. Write it down in `docs/design/README.md`.

## Rules

- 1200 × 630 px, JPG or PNG, under about 300 KB. Everything important inside the middle 1080 × 540.
- **One message, one picture.** Up to about seven words, at least 60 px, readable at 250 px wide. It isn't the page's title again: it's the reason to open it.
- The brand small, in the same corner every time. The design system's fonts and colors.
- `og:image` is a full address, with `og:image:width`, `height` and `alt` in the page's language.
- **A changed picture gets a new file name** (a hash). Networks keep the old one for weeks otherwise.

## Made at build time

One template, fed by the route table and the content, writes `/og/<language>/<page>-<hash>.jpg` for every page. Titles that don't fit fail the build instead of being cut.

- **Astro:** an endpoint with `getStaticPaths`, HTML and CSS turned into a picture by Satori and sharp, or screenshots of a hidden template page by Playwright when the design needs real CSS.
- **Next.js:** `opengraph-image.tsx` in the route, with `ImageResponse` from `next/og` <!-- verified: https://nextjs.org/docs/app/api-reference/file-conventions/metadata/opengraph-image, 2026-12-22 -->.
- Load the fonts as files, with the letters every language needs: a missing č shows as a box.

A page worth more (a launch, a case study) can have a hand-made one; the entry's `image` field wins over the template.

## Check

A contact sheet of all of them, looked at by eye, every language. After launch, one link per type in the networks the owner uses.
