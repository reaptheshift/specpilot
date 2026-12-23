---
name: site-forms
description: How a website takes input from visitors - contact and lead forms, newsletter, comments, booking - saved to a database first and emailed second, with spam protection, working without scripts, on D1 or Supabase, and tested without touching real inboxes or calendars. Load for every task with a form, a booking, comments or stored visitor data.
---

# Forms and visitor data

**Every message a visitor sends is saved before anything else happens.** Email fails, spam filters eat it, tokens expire. The database is the record; the email is a notice.

```
form → validate → spam check → save → email → answer to the visitor
```

| Building | Read |
|---|---|
| Any form | `references/form.md`: tested code |
| Which database, and its setup | `references/data.md` |
| Booking a call or a visit | `references/booking.md` |

## Rules

- **A form is a feature** with a name agreed with the owner: `src/features/contact/`. Its UI, schema, script and server logic live together.
- **It works with scripts off.** The `<form>` has `method="post"` and an `action` with a real address. Without a `method`, a failed script puts the visitor's name, email and message in the page's address.
- **Ask for less.** Every field needs a reason. Name, email and message are usually enough. Labels are visible, never only a placeholder; `type`, `autocomplete` and `inputmode` are set; inputs are at least 16 px, so iPhones don't zoom in.
- **Validate twice:** the browser's own validation for the visitor, the schema on the server for real.
- **Errors in words, next to the field**, in the page's language, announced to screen readers, with what was typed still there.
- **Spam:** a hidden field and a minimum fill time first. Turnstile when spam still arrives (free, no puzzles). A suspicious message is **saved as spam without an email**, never thrown away: a wrong guess can be found in the admin. Bots see the same answer as people.
- **After sending:** say what happens next and when ("We answer within one working day"). Send a confirmation email only if the owner wants one.
- **The privacy policy is linked** at the form, and says how long messages are kept.
- **The visitor's data stays out of logs, analytics and addresses.** Events say "a form was sent", never who sent it.

## Who reads it

- **The owner's own site:** the email, and the database when needed.
- **A client's site:** the admin dashboard lists every submission with its status (new, read, answered, spam) (`site-admin` skill). The site saves to its own database and never waits for the admin.

## Comments

Saved with `status: pending`, shown only after approval. Name and text, email optional and never shown. The page renders them as text, never as HTML. Replies come from the admin. A static page shows new approved comments after its next build, or loads them from a small endpoint.

## Email

One provider behind one file, `src/server/email.ts`. ★ Postmark; Resend is just as good; use the one the client has. Two servers or keys: production delivers, staging uses the sandbox. Local development has no key and logs that an email would have gone out. The sending domain is verified (SPF or Return-Path, DKIM, DMARC) before launch: DNS can take a day, so it's a **Start now** prerequisite.
