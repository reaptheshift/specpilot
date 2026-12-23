# The launch checklist

The Launch milestone's release task holds this list. An agent proves each line it can and writes the result next to it. The owner's lines are marked **you**.

## Before, on staging

**Content**
- [ ] No `TODO(owner)`, no placeholder text, no draft that should be live
- [ ] Every language complete, read by someone who speaks it: **you**
- [ ] Names, prices, address, phone, opening hours are right: **you**
- [ ] Privacy policy, terms, company details, approved: **you**
- [ ] Permission for client names, photos, testimonials: **you**

**Every page**
- [ ] Unlighthouse 90 or more everywhere, the list of what isn't 100
- [ ] UI check, full set: no findings
- [ ] End-to-end tests in Chromium, WebKit and Firefox
- [ ] 0 broken links, links to other sites included
- [ ] Titles, descriptions and share images looked at, every language
- [ ] Structured data valid in both online tools, one page per type
- [ ] Favicons on a light and a dark tab, on a phone's home screen
- [ ] The 404 in every language

**Working**
- [ ] A form sent from a phone arrives in the database and the inbox
- [ ] Spam protection on, sender domain verified, the email isn't in spam
- [ ] The booking works and is cancelled again
- [ ] Redirects from the old site, every one
- [ ] The admin: someone from the client changed a text, added a picture, published: **you**

## Going live

- [ ] A copy of every DNS record
- [ ] Production's own database, secrets, email server
- [ ] The owner merges `staging` into `main`: **you**
- [ ] The workflow is green, the live address serves this version
- [ ] `https`, one host, the other one redirects
- [ ] `robots.txt` open, no `noindex` left, `sitemap.xml` answers
- [ ] Existing email still works

## Right after

- [ ] **Search Console:** domain verified, sitemap submitted, read without errors
- [ ] **Analytics:** a visit and one test message seen in Realtime, nothing before consent, the test deleted
- [ ] One real message and one real booking on production, by hand, both deleted: **you** and the agent
- [ ] One real purchase, when the site sells: paid, delivered, refunded: **you**
- [ ] `isitagentready.com` scan, `llms.txt`, `agents.md`, Markdown pages; on Cloudflare, Search for Agents answers
- [ ] The Rich Results Test on the live address
- [ ] A shared link in the networks they use
- [ ] Unlighthouse on the live site
- [ ] Phone check on a real iPhone and a real Android, and inside Instagram's or Facebook's browser: **you**
- [ ] An uptime check that writes to someone

## A week later

- [ ] Search Console: which pages are in, which aren't
- [ ] Messages without a notice, errors in the logs
- [ ] The first numbers, sent to the owner in five lines

## Handoff

Who owns each account, what each costs, what expires and when (tokens, domain, trial), the editor's guide, how to ask for a change, how to go back to the previous version. Agree who runs `/site-checkup` every month, and put the first date in the calendar.
