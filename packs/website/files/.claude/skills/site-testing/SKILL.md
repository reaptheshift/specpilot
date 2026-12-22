---
name: site-testing
description: How a website is proven - end-to-end tests of links, forms, menus and languages, tests that never pollute production data, analytics, inboxes or calendars, the link check, Unlighthouse with 90 as the floor and 100 as the goal, and the launch checklist. Load in Foundation, for every form or page task, and in Launch.
---

# Site testing

| Command | What it proves | When |
|---|---|---|
| `pnpm checks` | Types, lint, format, unit tests, build | Every task |
| `pnpm ui-check` | Each page at every size: overflow, targets, contrast, accessibility | Every UI task |
| `pnpm test:e2e` | People can do what they came for | Every page and form task, every push |
| `pnpm test:links` | Not one broken link | Every push |
| `pnpm test:lighthouse` | Speed, accessibility, best practice, SEO of every page | Every milestone, Launch |

They run on the **production build**, locally. The dev server hides problems.

## End-to-end tests (Playwright)

Tested setup, config and scripts: `references/e2e.md`. Start from it.

**From the route table, so a new page is tested by itself.** For every page in every language:

- answers 200, has a unique title and description, one `<h1>`, the right `lang`, a canonical, `hreflang` that points both ways, valid structured data, `alt` on every image, its Markdown version and share image exist;
- no error in the console, no request that fails.

**By hand, for this site:**

- The header: hides on the way down, comes back on the way up; the phone menu opens, locks the page, closes four ways, gives focus back.
- Accordions and dialogs, by mouse, touch and keyboard.
- Every form: sent, wrong input, spam, no scripts, the server failing (`site-forms` skill, `form.md`).
- The language switch goes to the same page. A wrong address shows the 404 in the right language with its button, and answers 404.
- With reduced motion and with scripts off, everything is readable.
- The main journey from a search result to a sent message, on a phone.

Sizes: 360 × 800 and 1440 × 900. Chromium on every run, WebKit and Firefox at every milestone: Safari is where menus and dialogs break.

Find things as people do: by role and visible name, never by class. Wait for a state, never for a number of seconds.

## Never pollute anything real

| | Local | Staging | Production |
|---|---|---|---|
| Tests marked `@smoke` (only read) | ✓ | ✓ | ✓ |
| Tests marked `@form` (write) | ✓ | ✓, and delete what they made | **never** |
| Analytics | blocked in the test browser and in Unlighthouse, and the script isn't there | the same | blocked in both |
| Email | none sent | the sandbox server | — |
| Bookings | — | the test event type, cancelled in the same test | one by hand at launch, cancelled |

- What a test writes is recognizable: `e2e+<run>@example.com`, the message starts with `[E2E]`. Cleanup runs also when a test fails, and the next run removes leftovers.
- `playwright.config.ts` **refuses** to run `@form` tests against the production address.
- Spam protection stays on. Tests use Turnstile's official test keys, locally and on staging. <!-- verified: https://developers.cloudflare.com/turnstile/troubleshooting/testing/, 2026-12-22 -->

## Links

`pnpm test:links` walks the served build with linkinator, following every link, image, file and `#anchor`. **0 broken, and no link inside the site that redirects.** Links to other sites are checked at Launch and in `/site-checkup` (`pnpm test:links:all <address>`), not on every push: they fail for reasons that aren't ours.

## Unlighthouse

`pnpm test:lighthouse` walks the whole site and measures every page. <!-- verified: https://unlighthouse.dev/integrations/ci, 2026-12-22, and by running it -->

- **90 is the floor for every page in every category. 100 in all four is the goal.** Below 90 the milestone isn't done. Between 90 and 100, the report says what's left and what it would take.
- Measure as a phone, three runs per page, take the middle one. A slow or busy computer gives false lows: measure again before fixing.
- **Fix, measure, fix.** Usual reasons, in order: the first image, a font, a script from outside, images without the right size, contrast.
- Staging is `noindex`, so its SEO score is always low. Measure SEO on a local production build, and on the live site after launch.

## Launch, and after

`references/launch.md`. Once the site is live, `/site-checkup` every month.
