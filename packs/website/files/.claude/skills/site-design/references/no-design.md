# When there is no design

A missing design never stops a website. You make the look yourself from the owner's answers, and the rest of the workflow is the same: design system first, then the sections, nothing outside it.

**There are no taste rules in this template, on purpose.** No list of fonts, colors or layouts to prefer or avoid. Don't add any to the project either: what the owner decides about the look goes into `docs/design/README.md`, for this site only.

## 1. Collect what exists

Most of it is asked in round 1. Take what's there and don't ask twice:

- The brand: logo, colors, fonts, a favicon. What exists is kept, unless the owner wants it changed.
- Sites they like, and what they like about each one.
- How the site should feel, in their words, and who it's for.
- The texts and pictures, or who makes them (`assets.md`).

Nothing at all? Then you choose, and the owner corrects what they see.

## 2. Decide and show

1. Choose the values for the design system: colors, type, spacing, shape, motion. Each one comes from an answer, or is your choice; write down which.
2. Build the design system and `/design-system` (`design-system.md`). **The values in that file's example are only an example:** never ship them as a site's look.
3. Build one page with it, in the site's real words, for phone, tablet and desktop.
4. The owner looks at both and says what to change. Change the tokens, not single sections, then go on with the other pages.
5. Screenshots of the approved page go to `docs/design/screens/`. From here on they are the design: tasks link to them and verifiers compare with them.

## 3. What always holds

The same as with a design, from the template's rules:

- Only the design system, and every section built the same way (`design-system` rule).
- Semantic HTML and one main wrapper (`markup` rule).
- How the header, menus, accordions, dialogs, hover and cursor behave (`interaction` rule).
- Animations made without waiting to be asked, then shown to the owner (`site-motion` skill).
- A designed 404 with a button that leads back.
- Phone, tablet and desktop, enough contrast, text of at least 16 px.
