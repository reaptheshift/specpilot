# Shape: what it is, and what it starts from

After the intake, before round 1. Two decisions, usually in **one message**, both proposed by you and made by the owner:

| Decision | Where it comes from |
|----------|---------------------|
| **What kind of thing is it?** (website, web app, mobile app, desktop app, command-line tool, API, library, automation, hardware) | The needs in the brief (§ 1) |
| **What does it start from?** One of Loxper's templates, or none | The kind, and the four ◆ answers of the intake: accounts, money, content, design (§ 2) |

The technology follows: a template brings it (Tech.md § 1 **Decided** or **Proposed**), and without one the plan proposes it (`technology.md`). What product it is (a store, a SaaS, a booking tool) is for the rounds. The kind can differ per surface: a website and dashboards on the web, a scanner at the door as a mobile app.

`.loxper/manifest.json` → `type` says where the project is now. `null`, the usual case: nobody has chosen, so propose (§ 1–3). A template's name: the owner chose it at the start, so check that it fits (§ 5).

## 1. The kind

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

## 2. What it starts from

Loxper has tested templates for two kinds. Everything else starts without one.

| Template | It fits when | What it brings | What it has no parts for |
|---|---|---|---|
| **`website`** (Astro or Next.js, recommended from their answers) | People **read** it, find it on Google, send a form, book, or buy one or a few things. Company site, landing page, portfolio, blog, shop window, whatever the size | The rules and tested parts for a design system, navigation, forms, languages, SEO, AI agents, an admin for a client, staging and launch | Accounts, roles, rules about who may see which record, screens people work in all day |
| **`web-app`** (Next.js + Supabase) | People **sign in and work** in it: SaaS, dashboard, internal tool, marketplace, a store with stock and customer accounts | A starter app connected to Supabase (sign-in, database, files), shadcn/ui's components, and the rules for data access, server code and security | Marketing pages in several languages, SEO, a blog, texts a client edits; it also needs a paid database in production |
| **none** | A mobile or desktop app, a command-line tool, an API, a library, an automation; or an owner with a technology of their own in mind | The whole workflow, for any technology. The plan proposes the stack, and the rules and checks are written for this project | — |

- A website with one form, a booking or a small signed-in area is still a website. When both are big, the web app template carries the product, and the website is one of its surfaces.
- A template for mobile apps is planned. Until it exists, a mobile app starts without one: say so.
- A technology the owner asked for wins over a template that would fit otherwise. Name the template once, in a sentence.

## 3. The proposal

One message, plain words, no list of technologies: what it is, what you recommend starting from, and what they said that points there. **Always show all three starts**, with an honest line on when each would be the better choice.

```markdown
**This is a web app.** Salon owners sign in every day, see their own bookings and nobody else's, and clients pay in it. It works on every phone from a link, so nobody needs an app store.

**I'd start from our web app template.** It comes with a service for sign-in, a database that can keep each salon's data apart, ready-made buttons, forms and tables, and the rules the agents follow for all of it. We decide only what's special about yours.

| Start from | What it means for you | When it would be the better choice |
|---|---|---|
| (a) The web app template ★ | A tested base for accounts, data and dashboards | — |
| (b) The website template | Made for pages people read: Google, languages, a blog | If salons only needed a page and a booking form, with no accounts |
| (c) No template | I propose the technology in the plan, and the agents write the project's rules themselves. Slower to start | If you want a technology the template doesn't use |

Reply with a letter, or tell me what I've got wrong.
```

- **When the kind itself is open** (an installable web app or a store app, a website or a full product), ask that first, in the same format: the options with what each means for them, one ★ with its reason. Then the start.
- **When no template fits,** recommend none and say in half a sentence why the other two don't.
- They picked the ★, or none where the ★ was a template: go to § 6. For none, say once what they give up (the tested parts); it's a fine choice, so no second question.

## 4. They chose a template that doesn't fit

When the owner picks a template that fits worse than your ★, now or at the start, **ask once more before you go on**. Two to four reasons, each one tied to something they said, each with what it would cost them. Never "it's not recommended" alone.

```markdown
**Are you sure about the website template?** It can be done, but I'd advise against it here:

- **Accounts:** you said salon owners see only their own bookings. The website template has no parts for that, so the agents would build and check it from scratch, and a mistake there shows one salon's data to another.
- **Daily work:** staff would move bookings all day. The template's parts are for pages people read, so every one of those screens starts from nothing.

- (a) The web app template ★
- (b) The website template anyway: I'll plan the missing parts as tasks of their own
- (c) No template
```

Where the reasons usually are:

| They want | For | Check these |
|---|---|---|
| `website` | An app | Sign-in and roles, who may see which record, many screens with shared data, a store with stock and customer accounts |
| `web-app` | A website | The database's monthly cost and upkeep for pages that need none; SEO, languages, blog and client editing would be built from scratch; a structure made for signed-in screens |
| Either one | Anything that isn't in a browser | None of its parts or checks apply: they would describe the wrong thing to every agent |

If they stay with it, **it's decided**: don't bring it up again. Write the reasons and their choice under `## Shape`, and plan every missing part as work of its own in the milestones, never as a surprise during building.

## 5. The template was chosen at the start

The owner picked it in the installer because they know what they're building. Check it against the brief and say the result in one or two lines:

- **It fits:** "The web app template fits: everything you described works in a browser (booking, payments, email reminders, adding it to the home screen)." Go on.
- **Another start fits better:** § 4, with your ★ on the one that does.
- **It fits, except for one need:** name the need, what the template can and can't do about it, and the options. For example, background location tracking: (a) drop or simplify the need, (b) keep the template and add a small mobile app later as its own milestone, (c) drop the template and choose the technology together. ★ with the reason; the owner decides.

## 6. Lock it in

Do these in order. Nothing is built yet, so the template can still be added, changed or dropped.

1. **When the start differs from the manifest's `type`,** change it:
   1. Commit the discovery files: `Discovery so far`. The command needs a clean tree.
   2. Run the one that fits (in a PowerShell shell write `npx.cmd`):

      | To | Command |
      |---|---|
      | The website template | `npx --yes create-loxper@<manifest "loxper" version> update --type website --yes` |
      | The web app template | `npx --yes create-loxper@<manifest "loxper" version> update --type web-app --yes` |
      | No template | `npx --yes create-loxper@<manifest "loxper" version> update --no-template --yes` |

      It adds the template's rules and skills, and its VS Code extensions when the owner took ours at the start. It takes out the old template's files nobody changed, and puts Tech.md back to the new start. The brief stays. If it says pnpm is missing, ask me, then install it the way the message says.
   3. Commit: `Website template`, `Web app template` or `Drop the template`.
   4. **From no template: go on in this session.** It hasn't loaded the new files, so read them now: `CLAUDE.md` (it replaces the one this session started with), `docs/constitution/Tech.md`, and the template's planning skill in `.claude/skills/` (`website-planning/SKILL.md` for a website). Sessions after this one load everything by themselves.
      **From one template to another, or to none:** ask me to start a new Claude Code session and run `/plan-project`. This one still holds the old template's guidance. It resumes at this step: confirm the choice in one line and finish it.
2. **Write `## Shape` in `brief.md`,** last, so a session that stops before it resumes here:

   ```markdown
   ## Shape
   - **What it is:** <the kind, per surface when they differ>
   - **Starts from:** <the website template | the web app template | no template>
   - **Why:** <what they said that decided it>
   - **Against the recommendation:** <only when they chose another one: the reasons given, and the missing parts to plan>
   ```
3. **Without a template,** also add the row to `docs/constitution/Tech.md` § 1: `| Kind of product | <their choice> | | Decided | <why, one line> |`.

Never plan around a need the start can't meet without saying so.
