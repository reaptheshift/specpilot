# Round 1: questions every project gets

The categories below apply to every kind of project. The kind files (`kinds/*.md`) add the interface and distribution questions, the product files (`products/*.md`) add their own category, `layout.md` adds the surfaces. Skip anything the brief already answers, and swap a question that doesn't fit this project (note each swap at the top of `round-1.md`). Number the questions straight through the round.

The intake already covered the problem, the people, the business model and success: don't ask those again here. Turn what's still open in the brief into questions with a ★.

## A. Users & access

- **Accounts?** none, all public · optional · required · invite or admin-created only
- **Roles?** one kind of user · user + admin · 3–5 roles · fine-grained permissions
- **Sign-in method?** email + password · magic link · social login · company single sign-on
- **Who manages content and data day to day?** we do · a non-technical client · a technical client · a team with editor roles
- **Several organizations in one app?** no · one per customer (workspaces) · one per customer with users in several · not sure yet

## B. Content & data

- **Where does content live?** in code or Markdown · a headless CMS · a custom admin over the database · an existing platform through its API
- **How many main items (products, bookings, records) in the first year?** < 1k · 1k–100k · 100k–10M · more
- **Media?** a few images · many images · video · uploads by users
- **Languages?** one · two · three or more · includes right-to-left
- **Data that must never be lost or must be kept?** nothing special · daily backups · legal retention (invoices, records) · an export the owner can take anywhere
- **Data from somewhere else at launch?** none · a spreadsheet · an old system's database · an outside API

## C. Integrations

- **Payments?** none · cards via a local provider · cards via Stripe or another international one · offline only (cash, bank transfer)
- **Email?** none · transactional only · marketing only · both
- **Other messages?** none · SMS · push notifications · chat apps (WhatsApp, Viber)
- **Search?** none · simple search in the database · a search service · AI / semantic
- **Analytics and tracking?** none · privacy-friendly · Google Analytics + consent · analytics + ad pixels + consent
- **Other systems to connect?** none · CRM · ERP, inventory or accounting · shipping or courier
- **AI features?** none · text (summaries, answers) · images or documents in, structured data out · an assistant inside the product

## D. Launch, quality & constraints

- **Environments?** production only · production + a preview per change · production + staging · all three
- **Testing depth?** critical paths only · critical paths + unit tests of the logic · broad unit + end-to-end · the verifiers' checks only
- **Legal and compliance?** nothing special · privacy + cookie consent · privacy + consumer or e-commerce law · industry-specific (health, finance, children)
- **Who owns the accounts, and who pays for them?** we create them, the client pays · the client gives us access to theirs · the client creates them with our steps · mixed, per service
- **Process weight?** light: plain tasks, verify only risky ones (★ websites, landing pages, CLIs, scripts, small tools) · full: objectives, every task verified (★ web apps, SaaS, mobile apps, stores with accounts or payments, anything with a real data model) · light now, full for later milestones with money or accounts · full everywhere

## Design

Only when people look at it, and never for a website: `products/marketing-site.md` has its own. The intake already asked whether a design exists; ask only what's still open.

- **What do we design from?** a Figma file · HTML and CSS, or pictures · sites we like, no design · nothing yet: propose one
- **What exists of the brand?** logo, colors and fonts · only a logo · only a name · all of it should change
- **Does the design cover every screen and phones?** yes · the main screens only · desktop only · there's no design

A design that exists is a prerequisite like a password: ask for the file itself. With none, the rules for a look that doesn't seem generated are in the `design-quality` skill (a template may bring its own).

Every account, key, login and test resource the project needs is collected **before building starts**, like a client handing a project to an agency. Don't ask whether; ask only who owns and pays (above).
