# Foundation: Team board (example)

> An example that ships with plan-view, so the overview has something to show. The project, services and prices are illustrative.

**Status:** 🔵 Approved with the plan · **Template:** Web app (Next.js + Supabase) · **Written:** 2026-12-11

## In one paragraph

Team board is a **web app** where a small team shares boards of cards: they sign in with their email, create boards, add and move cards between columns, invite teammates and see what changed. It runs in the browser on a laptop or a phone; nothing to install. It's hosted on Vercel, and its data lives in Supabase.

**Fit check:** the web template fits. Everything described works in a browser: sign-in by email, boards that update for the whole team, invites by email. A native app would only be needed for push notifications while the phone is locked; email covers that for now.

## Surfaces

| Surface | Who uses it | Device | Address |
|---------|-------------|--------|---------|
| Board app | Team members | Laptop first, phone too | `app.teamboard.example` |
| Invite page | People invited to a board, before they have an account | Phone or laptop, from the email | `app.teamboard.example/invite/…` |

## Where it runs

```mermaid
flowchart LR
  member["💻 Team member<br/>browser"]
  invited["📧 Invited person<br/>email link"]

  subgraph vercel["Vercel (hosting)"]
    app["Team board app<br/>pages + server code"]
  end

  subgraph supabase["Supabase (backend)"]
    db[("Database<br/>boards, cards, activity")]
    auth["Sign-in<br/>email links"]
    realtime["Live updates<br/>board changes"]
  end

  resend["Resend<br/>invite emails"]

  member --> app
  invited --> app
  app --> db
  app --> auth
  realtime -- "card moved" --> member
  app -- "sends an invite" --> resend
  resend --> invited
```

- **In the browser:** the board itself. Nothing to download.
- **On Vercel:** the app: it shows the pages and runs the code that must stay private.
- **In Supabase:** everything that has to be remembered (boards, cards, who did what), sign-in by email link, and live updates so a moved card appears for everyone.
- **Outside services:** Resend sends the invite emails.

## What it's made of

| Piece | What it does for you | Why this one | Cost | Status |
|-------|----------------------|--------------|------|--------|
| **Next.js** | Builds the pages people see and the private server code behind them | The most used framework for this kind of app; fast pages | Free | From the template |
| **React** | Makes the board interactive: dragging cards, live updates | Comes with Next.js | Free | From the template |
| **TypeScript** | Catches many mistakes before the app runs | Standard with Next.js | Free | From the template |
| **Tailwind CSS + shadcn/ui** | The look: buttons, dialogs, the board's columns and cards | Ready-made, accessible building blocks styled to your brand | Free | From the template |
| **Supabase** | Stores boards and cards, signs people in by email link, sends live updates | One service for the whole backend; a real Postgres database you can take elsewhere | Free while building; ~$25/month in production | From the template |
| **Zod** | Checks every form and request, so bad data never reaches the database | Standard pair for TypeScript | Free | From the template |
| **Vercel** | Hosts the app and gives every change a preview link | Made for Next.js; no setup | Free while building; ~$20/month in production | Proposed |
| **Resend** | Sends the invite emails | Simple, reliable, free tier covers launch | Free up to a few thousand emails a month | Proposed |
| **pnpm, ESLint, Prettier** | Tools the agents use to install, check and format the code | Set up by the template | Free | From the template |

## Code layout

**One app, one area per surface.** Both surfaces share the brand, the components and the data, release together, and the team is small: nothing here needs separate apps.

```text
src/
  app/
    (board)/        the board app: boards, a board, settings
    invite/         the invite page
  features/
    boards/         boards, columns and cards
    teamwork/       invites, members, the activity feed
  components/       shared UI (shadcn primitives in ui/)
  lib/              Supabase clients, env, logger
supabase/           migrations and local config
```

## Environments

```mermaid
flowchart LR
  local["🧪 Local<br/>your computer<br/>test data"]
  staging["🔍 Staging<br/>preview link<br/>test emails"]
  prod["🚀 Production<br/>app.teamboard.example<br/>real teams"]

  local -- "agents push a change" --> staging
  staging -- "you approve the milestone" --> prod
```

| Environment | Where | What it's for | Data | Outside systems |
|-------------|-------|---------------|------|-----------------|
| **Local** | Your computer and the agents' copies | Building and every automatic check | Made-up test data | Resend's test address only |
| **Staging** | A Vercel preview link + a free Supabase project | You try each milestone before it goes live | Test data you can reset | Resend test mode |
| **Production** | `app.teamboard.example` on Vercel + Supabase Pro with daily backups | Real teams | Real, backed up daily | Real emails |

## How we make sure it works

| What | Checked by | When |
|------|-----------|------|
| The code is correct: types, rules, formatting, tests, a successful build | Automatic checks | Every task |
| The pages look right on phone, tablet and desktop, with no accessibility problems | The UI check: screenshots at each screen size | Every task that changes a page |
| Invites arrive and the link works | Resend's test address | The invite tasks |
| It feels right with a real team on real devices | **You**, with step-by-step instructions | `/qa` after each part, and before launch |

## What you'll need to provide

- P01 A Supabase account and a dev project
- P02 The Supabase MCP sign-in in Claude Code
- P03 A Vercel account
- P04 A GitHub repository for the project
- P05 A Resend account and API key
- P06 The sender domain verified in Resend (DNS can take up to 48 hours)
- P07 The production domain

## Open questions

- Should a board have a public read-only link? Not in M01; decide before M02.
