# Intake: understanding the idea

The first conversation. The owner is the expert on their business, their users and their problem, so the questions are **open**: they answer in their own words, and the agent listens for what matters to them. No options, no ★ here: options only offer what the agent already imagined, and they steer the answer.

## How it runs

1. **The description.** Save the owner's first description word for word to `docs/discovery/description.md`, with the date. If there's none yet, ask for one in a single open question ("Tell me about the project in your own words: what is it, who is it for, and why now?") and stop.
2. **Follow-ups**, a few at a time, until the checklist below is complete:
   - **3–5 questions per message**, the most important first. Each one in plain words, with an example answer so nobody faces a blank page.
   - **Easy to scan**, laid out like this, with a blank line between questions:

     ```markdown
     **1. Who pays for this, and how?**
     You said salons would use it every day; it's not clear who the customer is.
     - Do salons pay, clients, or both?
     - Once, monthly, or per booking?

     _For example: "Salons pay a monthly fee, clients book for free."_
     ```

     The question in bold on its own line. At most one sentence of context. At most two sub-questions, as bullets; if there are more, it's two questions. The example on its own line, in italics. Never a paragraph with the questions inside it.
   - Build on what they said: quote their words back, ask about what they mentioned first or more than once, follow up on anything surprising.
   - A vague answer gets one more open follow-up on that point. If it stays vague, offer 2–3 short options as a fallback ("is it closer to…?").
   - "I don't know" is a valid answer: note it as open. The rounds bring it back later with a ★.
   - They can paste documents, links, screenshots or an existing site: read them and ask only what they don't answer.
   - Usually 2–4 messages. Stop asking when the checklist is complete, not after a fixed number.
   - **Accounts, money, content and design are asked in every intake** they can apply to: they decide what the project is built with (`shape.md`), and owners rarely bring them up. Ask by what people do, not by feature: "Does anyone need to log in, and what do they see that others don't?", "Does anybody pay here, and for what?", "A month after launch, who changes a text or a price, and how?", "Do you have a design, or sites you like?".
3. **Playback.** Write "Here's what I understood" in one message, following the brief below, and ask the owner to correct anything or confirm. In the message, a heading per section and short bullets; no tables (a terminal breaks tables with long cells into stacked blocks). The saved brief keeps its table. When they confirm, save `docs/discovery/brief.md`.

## The checklist

The intake is complete when each item has an answer (or is noted as open):

| Item | What you need to know |
|------|-----------------------|
| **The problem** | What doesn't work today, for whom, and what it costs them (time, money, mistakes, lost customers) |
| **The people** | Every kind of person who will use it, what each one does today, and where: on a phone on the go, at a desk, at a counter, on a shared tablet |
| **The main flow** | The one journey that must work perfectly, from the first step to the result, in the owner's words |
| **Other flows** | The other things people need to do, roughly in order of importance |
| **The business** | How it makes money or why it exists: paid by users (one-off, subscription, per use), free, open source, internal tool, built for a client |
| **Success** | What must be true in a few months for this to have been worth it |
| **Accounts** ◆ | Whether anyone signs in. Who (customers, staff, an admin), who lets them in, and what each one may see and do that others may not |
| **Money** ◆ | Whether anyone pays through it: for what, once or every month, how many different things, which payment provider they already use, and which country the business is in |
| **Content** ◆ | What changes after launch (texts, pictures, products, prices, records), who changes it, how often, and whether that person is technical |
| **Design** ◆ | Only when people look at it: a design they have (Figma, HTML and CSS, pictures), sites they like, or nothing yet; and what exists of the brand (logo, colors, fonts) |
| **What exists** | Data, an old system, code, other accounts, a domain |
| **Outside parties** | Systems, providers or people it depends on: payments, a supplier's API, a fiscal or legal system, a partner |
| **Constraints** | Budget for running costs, legal or industry rules, where data must live, a team or a client who must approve, deadlines that change scope (not dates for the plan) |
| **Preferences** | Anything the owner already wants or refuses (a provider, a technology, one of our templates, "no app stores"), and why |

◆ These four decide the template. Don't play the brief back with one of them unasked. "Nobody signs in" and "no design yet" are full answers; one that can't apply (a command-line tool has no design) is skipped without asking.

## The brief

`docs/discovery/brief.md`, written from the conversation, confirmed by the owner:

```markdown
# Brief: <Project>

_Confirmed by the owner: <date>_

## The problem
<2–4 sentences, in the owner's terms.>

## The people
| Who | What they do today | Where they'll use it |
|-----|--------------------|----------------------|

## The main flow
<Step → step → result.>

## Other flows
- ...

## The business
<How it makes money or why it exists.>

## Success
- ...

## Accounts, money and content
- **Accounts:** <who signs in and what each may do, or nobody>
- **Money:** <what is paid for and how, or nothing>
- **Content:** <what changes after launch, and who changes it>

## Design
<What they have, what they like, what exists of the brand. "Nothing yet" is an answer. Left out when nobody looks at it.>

## What exists
- ...

## Outside parties
- ...

## Constraints and preferences
- ...

## Open
- <What the owner didn't know yet; the rounds come back to it.>

## Shape
<Written in the next step (shape.md): what it is, what it starts from, and why.>
```

Never put words in the owner's mouth: where the brief interprets, say so ("we understood…"). The confirmed brief is what round 1 builds on, so the rounds never ask again what it already answers.
