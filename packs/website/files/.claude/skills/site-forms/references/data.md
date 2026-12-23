# Where submissions live

One table for every form, `submissions` (`form.md`), whatever the database: which form, language, email, the answers, a status, when the notice went out. Comments and bookings get their own when the site has them. Describe each in `docs/constitution/DB.md`.

## Cloudflare D1 ★ for a site with forms

1. Two databases: `<name>` and `<name>-staging` (`pnpm exec cf d1 create`; needs the owner's Cloudflare sign-in). Their ids go in `cloudflare.config.ts`. An id isn't a secret.
2. Migrations are numbered SQL files in `migrations/`, never edited once they ran on staging. Local first, then staging and production through the deploy workflow, before the site.
3. Only `src/server/` touches it, always with `prepare` and `bind`. Never build SQL from text.
4. **D1 can go back to a recent moment** (`cf d1 time-travel`); look up how far on the current plan, and note it in Tech.md. A client's site also gets an export of the submissions they can download.

**`cf d1` commands change the real database unless they say `--local`.** Look at what's stored on staging with `cf d1 query <staging id> --sql "SELECT …"`. In production an agent only counts rows, unless the owner asks for more.

## Supabase, when the project has it

- The same table, with **Row Level Security on and no policy for visitors**. The server inserts with a key that never reaches the browser.
- Migrations in `supabase/migrations/`, local first. Staging is a separate project.
- A free project pauses after a week without use: staging can live with that, production can't. <!-- verified: https://supabase.com/pricing, 2026-12-22 -->

## Keeping and deleting

- Messages are personal data. Decide with the owner how long they stay (★ 12 months), write it in the privacy policy, and delete older ones with a scheduled job.
- Someone asks to be deleted: one place to do it, by email address.
- Spam goes after 30 days.
- **What nobody noticed:** a daily job looks for rows without `emailed_at` older than an hour, that aren't spam, and sends the owner one message about them.
