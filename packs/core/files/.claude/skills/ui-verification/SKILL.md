---
name: ui-verification
description: How agents verify UI. Breakpoint sets (core and full), the checks run at every breakpoint, the evidence required, severity levels, and the contract for the project's UI check tooling. Load in every verifier, and in the implementer for its self-check on UI tasks.
---

# UI verification

UI is verified in a real browser at real screen sizes, with screenshots as evidence. Reading the code is never evidence that a layout works.

## Breakpoint sets

Based on [Statcounter screen-resolution data, 2026](https://gs.statcounter.com/screen-resolution-stats), standard iPad sizes, and the Tailwind breakpoint edges. Review this list once a year.

**Core set**: used for every UI task.

| Device | Viewport (w×h) |
|--------|----------------|
| Small phone (Android) | 360×800 |
| Large phone (iPhone Plus/Max class) | 414×896 |
| Tablet portrait (iPad) | 768×1024 |
| Laptop | 1280×720 |
| Laptop (scaled 1080p) | 1536×864 |
| Desktop | 1920×1080 |

**Full set**: used for objective and milestone verification. It is the core set plus:

| Device | Viewport (w×h) |
|--------|----------------|
| Smallest supported phone | 320×568 |
| iPhone (notch class) | 375×812 |
| Pixel / mid Android | 384×832 |
| Modern iPhone | 393×852 |
| Tablet (iPad Air) portrait | 820×1180 |
| Tablet landscape | 1024×768 |
| iPad Pro portrait | 1024×1366 |
| Small laptop | 1366×768 |
| Laptop | 1440×900 |
| Large desktop | 2560×1440 |
| Tailwind edges (just below `sm` `md` `lg` `xl` `2xl`) | 639, 767, 1023, 1279, 1535 wide × 900 |

## Checks at every breakpoint

Automated (from the UI check tooling):
1. **No horizontal scroll:** the page is never wider than the viewport.
2. **Nothing escapes the viewport:** no visible element extends past the left or right edge.
3. **No clipped text:** no text is cut off by its container.
4. **No overlap:** interactive elements don't overlap each other.
5. **Tap targets:** on touch viewports (< 1024 wide), interactive elements are at least 44×44 px.
6. **Readable text:** body text ≥ 16 px on phones; form inputs ≥ 16 px (prevents iOS zoom).
7. **Images:** every image loads, isn't distorted (aspect ratio kept), and has `alt`.
8. **Console and network:** no console errors, no failed requests (4xx/5xx), no broken links on the page.
9. **Accessibility:** automated a11y scan (axe) shows no critical or serious issues.

Visual (the verifier looks at the screenshots):
10. **Matches the design reference** (Figma or screenshots in the task): spacing, typography, colors, alignment.
11. **Navigation works** at this size: the menu opens and closes and every item is reachable.
12. **Sticky or fixed elements** (headers, cookie banners, chat buttons) don't cover content or buttons.
13. **States:** loading, empty, error and success states render correctly where the task defines them.
14. **Long content:** long names, prices and translations don't break the layout.

Interaction (for the task's interaction checklist): click, hover, keyboard focus (visible focus ring, logical tab order), form input and validation messages, open/close behaviors.

**Marking what is meant to be that way.** Some designs break a check on purpose. Mark the element (or a wrapper) in the code, and the check skips it everywhere, so no verifier has to explain the same finding again:

| Attribute | Skips | Use for |
|-----------|-------|---------|
| `data-ui-check="allow-clip"` | check 3 | text truncated on purpose (`truncate`, an ellipsis), when the full text is reachable another way (a title, the page it links to) |
| `data-ui-check="inline-link"` | check 5 | a link inside a sentence, which keeps the line's height |
| `data-ui-check="allow-small"` | check 6 | small print that isn't body text (a legal line, a timestamp); `<small>` is skipped already |

Several values go in one attribute, separated by spaces. A mark is a design decision: the task (or the component's owner) adds it, and never to make a real finding disappear. Clipped text that hides something a person needs is a finding, marked or not.

## Severity

- **Blocker:** a user can't complete the flow at this size, or a check from 1–9 fails on a core-set size.
- **Major:** the flow works but looks clearly broken, or a full-set-only size fails checks 1–9.
- **Minor:** a cosmetic difference from the design that doesn't affect use.

Blocker and Major are FAIL. Minor is reported, but it doesn't fail the task unless an acceptance criterion covers it.

## Evidence

- Screenshots: `.evidence/<run-id>/<ID>/<route-slug>@<w>x<h>.png` (full page). `.evidence/` is gitignored.
- The JSON report from the UI check tool sits next to them.
- A PASS on a UI criterion must cite the screenshot paths and the check output. "Looks fine in the code" is not evidence.

## Tooling contract

Setting this up is a Foundation task (a ready implementation ships in `.claude/tooling/`: copy it into `scripts/` without the `.txt` suffixes, add the script and the dev dependencies listed in `.claude/tooling/README.md`). Until it exists, UI criteria are **NOT VERIFIED** (reason: "UI check tooling not set up") and go to manual QA.

The project provides, and `docs/constitution/Tech.md` § Checks lists:
- **Playwright** with Chromium, plus `@axe-core/playwright`.
- **`pnpm ui-check`**, a script that takes `--base-url <url>`, `--routes </a,/b>`, `--set core|full`, `--out <dir>`, and for every route × viewport:
  - takes a full-page screenshot,
  - runs automated checks 1–9,
  - writes `report.json` (route, viewport, check, pass/fail, details) and exits non-zero on any Blocker/Major.
- The verifier may write one throwaway `scripts/verify-<ID>.ts` (Playwright) for task-specific interactions, and deletes it afterward.
