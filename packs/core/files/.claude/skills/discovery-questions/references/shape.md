# Shape: what kind of thing to build

After the intake, before round 1. It settles the first of three separate questions:

| Question | Answered by |
|----------|-------------|
| **1. What kind of thing is it?** (web app, website, mobile app, desktop app, command-line tool, API, library, automation, hardware) | A template answers it. Without one: this step |
| **2. Which technology?** | A template answers it (Tech.md § 1 **Decided**). Without one: proposed in the plan (`technology.md`) |
| **3. What product?** (a store, a SaaS, a booking tool, an internal tool…) | Always discovery: the intake and the rounds |

The answer can differ per surface: a website and dashboards on the web, a scanner at the door as a mobile app.

## Without a template: propose the kind

Never ask "what do you want to build: a web app or a mobile app?" cold. Many owners ask for a mobile app when an installable web app does everything they need, and the other way round. Propose from what the intake showed.

**What decides it.** Look for these needs in the brief:

| Need | Points to |
|------|-----------|
| Works in any browser, shared by link, found on Google | Web |
| Used on phones, added to the home screen, works like an app | Installable web app (PWA): one codebase, no app store review |
| Must be in the App Store or Google Play (people search there, the brand expects it) | Native or cross-platform mobile app |
| Runs in the background while the phone is locked (location tracking, a step counter), or deep device access (Bluetooth devices, NFC beyond the basics, health data) | Native or cross-platform mobile app |
| Reliable push notifications on iPhone without asking people to install the web app first | Mobile app |
| Heavy offline work, local files, the operating system's menus, runs at startup | Desktop app |
| Used by developers or in scripts and pipelines | Command-line tool, library or API |
| Other systems call it, no people look at it | API or service |
| Runs on its own on a schedule or on events | Automation |
| Reads a camera, sensors or devices on site | Hardware: a small app or service on the device, often with a web page to look at the results |

**The proposal**, in one message, plain words:

```markdown
## What kind of thing to build

From what you told me, **★ an installable web app** fits best: clients open it from a link in the salon's Instagram, add it to their home screen, and get reminders by email, all without an app store. You said you don't need an App Store listing.

| Option | What it means for you | When it would be the better choice |
|--------|-----------------------|------------------------------------|
| (a) Installable web app ★ | One version for every phone and computer; updates reach everyone at once; no store review or store fee | — |
| (b) Mobile app (iPhone and Android) | A listing in the stores; reliable push notifications; about twice the work to build and keep up | If clients must find it in the App Store, or reminders must arrive as push notifications |
| (c) Both: web app now, mobile app later | Starts as (a); a later milestone adds the store apps on the same backend | If store presence matters, but not at launch |
| (d) Website with a booking form | The cheapest; no accounts; the salon manages bookings by hand | If the salon only needs requests, not a real calendar |

Reply with a letter, or tell me what I've missed.
```

When the owner picks, it's **locked in**: write it under `## Shape` in `brief.md` with the reason, and in `docs/constitution/Tech.md` § 1 as a row `| Kind of product | <their choice> | | Decided | <why, one line> |`. The technology for that kind is proposed later in the plan (`technology.md`).

## With a template: the fit check

The template already answers the kind and the technology. Check that the idea fits it before round 1, and say the result in one or two lines:

- **It fits:** "The web app template fits: everything you described works in a browser (booking, payments, email reminders, adding it to the home screen)." Go on.
- **Something doesn't fit:** name the need, what the template can and can't do about it, and the options. For example, background location tracking: (a) drop or simplify the need, (b) keep the template and add a small mobile app later as its own milestone, (c) drop the template and choose the technology with the owner. ★ with the reason. The owner decides; write the decision under `## Shape` in `brief.md`.

**Dropping the template** works only while the starter app isn't built, which is always the case at this step. With the owner's OK, run `npx --yes create-specpilot@<manifest "specpilot" version> update --no-template --yes` (it needs a clean tree: commit the discovery files first, `Discovery so far`). It removes the template's files nobody changed, its skills and MCP server, and resets Tech.md to the blank template; the brief and the rounds stay. Commit `Drop the template`, and ask me to restart Claude Code (the template's guidance, skills and MCP server are still loaded in this session) and run `/plan-project` again: it resumes at the shape step for a project without a template, above. Write `## Shape` only after that step, so the resume finds it open.

Never plan around a need the template can't meet without saying so.
