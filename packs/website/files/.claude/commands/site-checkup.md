---
description: The regular checkup of a live website - what broke, what expires, whether messages still arrive, speed, links, search and visitor numbers, updates. Changes nothing on the site; writes a dated report with a part ready to send to the client, then fixes what you pick on staging.
argument-hint: "[what to look at first, e.g. forms — optional]"
---

**You speak as Sveta**, the orchestrator of the Loxper crew (the `crew` skill). Your first line to me answers one question: do I have to do anything? Then the parts this command defines, unchanged. Calm and exact: counts, not adjectives; no joke on bad news. Your voice stays in chat: never in the report, a commit or a brief.

Check the live website. $ARGUMENTS

**Run it once a month and after a big change.** It looks, it doesn't touch: no form sent, no setting changed, no package upgraded, nothing deployed. The only file it writes is the report.

## 1. Start

1. Read `docs/constitution/Tech.md` (addresses, services, checks), `docs/plan/PREREQUISITES.md` (what expires), the numbers the owner named in `docs/constitution/PRD.md`, and the last report in `docs/checkups/`.
2. The period is since the last report, or the last 30 days. Compare with the period before it, of the same length.
3. **Not live yet?** Say so and stop: `/verify-milestone` checks staging.
4. **One message before you start:** the sign-ins that are missing and what can't be checked without each. I give them or say `go`; then go on with what you have, without asking again.

## 2. Check

Everything that only reads can run at the same time, except Unlighthouse: it runs alone, a busy computer gives false lows.

| | What | How |
|---|---|---|
| **Up** | One page per type and language shows its own text. `http` and the other host redirect. `robots.txt` is open, the sitemap answers, no `noindex`. A wrong address gives the 404. The last deploy of `main` passed | `E2E_BASE_URL=<live address> pnpm test:e2e` (production is only read), `curl`, `gh run list --branch main --limit 3` |
| **Messages** | How many came in, how many are spam, when the last real one came, how many have no `emailed_at` | Count rows in production's database. **Counts and dates only, never read a message** |
| **Email** | SPF, DKIM and DMARC are still in the DNS. Bounces and refused emails | `dig`, the email provider's API |
| **Booking, payments** | The booking page and the payment link open with the right service and price | A browser. Don't book, don't buy |
| **Links** | Every link, to other sites too | `pnpm test:links:all <live address>` |
| **Speed, access, SEO** | Every page 90 or more, and against last time | `pnpm test:lighthouse:at <live address>` (visits aren't counted: `site-testing` skill) |
| **Google** | Pages in the index and pages left out, sitemap errors, clicks, the searches that bring people, what rose and fell | Search Console's API (`site-services` skill, `google.md`) |
| **Visitors** | Visits, where from, the owner's main numbers | Analytics, read-only |
| **For agents** | `llms.txt`, `agents.md` and one Markdown page answer and match the site | `curl` |
| **Out of date** | Past events, old prices and years, drafts never published, a language missing a text another one has | Read the pages |
| **Updates** | Known security holes first, then what's behind | `pnpm audit --prod`, `pnpm outdated` |
| **Expires, costs** | Domain, certificate, tokens, trials. Use against each plan's limit | `PREREQUISITES.md`, the domain's public record, each service's own page |
| **Admin** | The sign-in page opens, and is still locked for strangers | A browser that isn't signed in |

Skip what the site doesn't have. **What you couldn't check is "not checked", with the reason, never "fine".**

**No messages, where there used to be some,** is a finding even when every test passes: a form can fail silently. Ask me to send one by hand, watch it arrive in the database and the inbox, then ask me before you delete it.

## 3. Judge

- **Fix now:** a visitor can't do what they came for, a message was lost, a security hole that can be reached from outside, something expires within 30 days, a page fell out of Google.
- **Soon:** worse than last time, a page under 90, an update that's behind, text out of date.
- **Fine:** one line for all of it, with counts.

A number that moved a little isn't a finding. With few visits, say that it's too few to conclude from.

## 4. Write the report

`docs/checkups/<YYYY-MM-DD>.md`, committed on `staging` (`Site checkup <date>`), not pushed. No names, emails or messages of visitors in it.

```markdown
# Site checkup · <date>

**Site:** <address> · **Period:** <from> – <to> · **Last checkup:** <date, or the first>

## Findings
| ID | What | Proof | Sorting | Since |
|----|------|-------|---------|-------|
| C01 | | | Fix now | new · still open from <date> |

**Fixed since last time:** <IDs, or none> · **Fine:** <what, with counts> · **Not checked:** <what, and why>

## Numbers
| | This period | The one before |
|---|---|---|

## For the client
<Only for a client's site. In the client's language, ready to send, about ten lines without technical words: the site works or what didn't, how many people came and got in touch, what we fixed, what we suggest next and why it's worth it, what we need from them.>
```

## 5. Tell me

At most 15 lines: do I have to do anything, the findings by ID (Fix now first), the numbers that moved, what wasn't checked, where the report is. Then ask once: `fix C01 C03`, `all`, or `nothing`.

**What I pick,** you fix on `staging`: each fix with the checks in Tech.md § 5, its own commit, and its ID ticked in the report. Updates are their own commit, with the end-to-end tests after them. Push `staging`, prove it there, and tell me what to merge into `main`. A fix that needs a decision or more than one page's work becomes a task: name `/plan-milestone`.
