---
name: discovery-questions
description: Miksadev project discovery. How the intake conversation, the shape proposal (what it is, and which template it starts from, if any), and the two question rounds work; the ★ recommendation rules; the one-message round format; how answers are saved; and which question-bank files to read for each kind of project and product. Load during /plan-project, /plan-milestone and /adopt-project.
---

# Discovery

Discovery builds a shared understanding of the project before anything is planned, the way a good agency runs it with a client: first understand the idea, then agree what kind of thing to build, then go through the details. It runs in four parts:

| Part | Format | What it's for | Saved as |
|------|--------|---------------|----------|
| **1. Intake** | A conversation: open questions | The owner explains the idea in their own words until the picture is complete | `docs/discovery/description.md` (word for word), `docs/discovery/brief.md` (confirmed) |
| **2. Shape** | One proposal with ★ | What kind of thing it is, and what it starts from: one of our templates or none. The owner decides; a choice that doesn't fit is asked once more, with the reasons | `brief.md` § Shape, Tech.md § 1 |
| **3. Round 1** | ~30 questions, 4 options, one ★ each | The details: users, data, integrations, launch, the kind's own questions, the layout | `docs/discovery/round-1.md` |
| **4. Round 2** | ~15 follow-ups, same format | Gaps, contradictions and implications of round 1 | `docs/discovery/round-2.md` |

**Open questions where the owner is the expert** (their business, their users, their problem). **Options with a ★ where the agent is the expert** (technology, standard choices, trade-offs).

## The Miksadev rule for questions

Don't ask *what to build*. Ask *what doesn't work today* and *what must be true when the work is done*.

| Bad | Better |
|-----|--------|
| Which filter do you want? | What makes finding a product hard today, and who struggles with it most? |
| Should we put a button here? | When the shopper finishes this step, what must be true? |
| Can you tell me more? | Who uses this, what do they do today, and what should they see afterwards? |

If an answer changes scope, behavior or cost, write it down and resolve it before planning.

## The bank is a floor, not a ceiling

The question files make sure the standard things are always covered. They are not the limit. Think the whole project through, as a senior developer would before quoting it, and add the questions **this** project raises that no bank covers: a legal rule of its market, a flow that breaks when two people act at once, a cost that grows with usage, a dependency on one outside party, data that must never be lost. Those questions are often the most valuable ones in the round. Mark them `(project-specific)` after the question.

## Which files to read

Read them **before writing round 1**, and list the ones you read at the top of the round so the owner can see the bank fits.

| Read | When |
|------|------|
| `references/intake.md` | Always, before the intake |
| `references/shape.md` | Always, after the intake |
| `references/product.md` | Always: the questions every kind of project gets |
| `references/kinds/web.md` | A web app or website, or any surface that is one |
| `references/kinds/mobile.md` | A mobile app, or any surface that is one |
| `references/kinds/cli.md` | A command-line tool or script |
| `references/kinds/api.md` | An API or service others call |
| `references/kinds/other.md` | A desktop app, a library, an automation, or something that runs on hardware |
| `references/products/<type>.md` | The product type when one fits: `store`, `saas`, `internal-tool`, `marketing-site` (every website reads it) |
| `references/layout.md` | The product has more than one surface (a website and a dashboard, a user and an admin side, an app and a web panel) |
| `references/technology.md` | Only while the technology is open: no template (`.loxper/manifest.json` → `type` is null), not an adopted project, and no **Decided** technology row in `docs/constitution/Tech.md` § 1 (the "Kind of product" row doesn't count) |
| `references/follow-ups.md` | Round 2 |

A product with several kinds of surfaces (a web dashboard and a mobile app) reads every kind that applies.

## Round format: one message per round

Present all questions of a round in **one message**, as text (not AskUserQuestion, which fits only 4 questions per dialog). Every question has **4 lettered options**, short (≤ 8 words) and mutually exclusive, and **exactly one ★ recommended option** with its reason in a few words.

Keep each question scannable: the question in bold on its own line, one question only, at most one sentence of context before the options. A longer explanation (a trade-off, a cost, what a term means) goes after the options as a short `Why it matters:` line. A blank line between questions.

```markdown
# Discovery — Round 1 of 2 (30 questions)

**What we're building:** a booking web app for hair salons, installable on phones (from the intake). If that's wrong, say so first.
**Already decided, not asked:** Next.js, Supabase, shadcn/ui, Tailwind, Zod, pnpm (the template, in docs/constitution/Tech.md).
**Question bank:** product, kinds/web, products/saas, layout.

Reply with one line per question: `1: a`, `2: c`. Custom answer: `7: custom — <your words>`.
`accept` takes ★ for every question you don't answer. `accept` alone takes ★ for all.

---

## A. Users & access

**1. Who can make an account?**
- (a) Nobody: everything is public
- (b) Clients optionally, salons always ★ (you said clients book without signing up)
- (c) Everyone must sign in
- (d) Only people the salon invites
```

When answers arrive: parse them, apply ★ where `accept` covers a question, ask again only about lines you couldn't parse, and save the round to disk (format below).

## Picking the ★ recommendation

The ★ comes from this project, never from habit. **Every ★ names its reason**, and the reason is something the owner said or something already decided. "It's what we usually do" and "it's already there" are never reasons on their own. In this order:

1. Already decided in `docs/constitution/Tech.md` (rows marked **Decided**), `PRD.md`, `DB.md` or the code. Then don't ask; list it under "Already decided".
2. Stated or clearly implied in the intake. Quote it: "(you said clients book without an account)".
3. Implied by earlier answers (round 2).
4. The most widely used, actively maintained option for this kind of project, checked on the web today when it's a technology or a service.
5. The safest option that is easy to reverse later.

If no option is clearly best, mark none and write `(no recommendation — please choose)`. A wrong ★ is worse than none: the owner tends to accept it.

## What not to ask

- Implementation details the planner decides: file structure, naming, libraries within an agreed stack.
- Anything already decided in the docs or the code, or already answered in the intake.
- Questions where three of the four options are obviously wrong for this project.
- Yes/no questions. Always give 4 meaningful options.
- Dates, deadlines and estimates. Agents don't plan with them.
- Technology questions a non-technical owner can't answer ("which framework?"). Ask about needs and constraints; propose the technology in the plan with the reason (`references/technology.md`).

## Saving answers

`docs/discovery/round-1.md` and `round-2.md`:

```markdown
# Discovery — Round 1

_Captured: <date>_ · _Kind: <web app, installable>_ · _Question bank: product, kinds/web, products/saas, layout_
_Already decided (not asked): <list>_

## A. Users & access

**1. Who can make an account?**
- (a) Nobody: everything is public
- (b) Clients optionally, salons always ★ ← chosen
- (c) Everyone must sign in
- (d) Only people the salon invites
```

Custom answers go below the options as `← custom: <user's words>`. Never edit or "improve" an answer. If one is ambiguous, ask about it in round 2.
