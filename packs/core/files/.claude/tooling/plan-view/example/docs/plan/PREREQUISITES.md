# Prerequisites: Team board (example)

Everything agents can't do themselves: accounts, credentials, CLI logins, dashboard and DNS steps, content, test resources and decisions. Provide each item before building starts and tick it when it's in place. Agents check the ticks before they start.

**Provided:** 3 of 7 · **Next:** P02, P05, P06 and P07

## Start now (long lead time)

- P06 Sender domain verified in Resend: DNS changes can take up to 48 h

## M01 — Team board

### P01 — Supabase account and dev project
- [x] Provided
- **Kind:** account
- **For:** the database, sign-in and live updates (Tech.md § 4, Supabase)
- **Who:** you
- **Account and billing:** your account; free plan while building
- **Plan and cost:** free until launch
- **Goes to:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`
- **Agent checks it with:** `pnpm dlx supabase projects list` shows the project
- **Needed by:** M01 (T001, T003)
- **Lead time:** none

### P02 — Supabase MCP sign-in in Claude Code
- [ ] Provided
- **Kind:** CLI login
- **For:** agents read the schema, logs and advisors of the dev project
- **Who:** you, once
- **Steps:** 1. Run `/mcp` in Claude Code. 2. Pick supabase and sign in.
- **Agent checks it with:** the MCP lists the dev project's tables
- **Needed by:** M01 (T001)
- **Lead time:** none

### P03 — Vercel account
- [x] Provided
- **Kind:** account
- **Who:** you
- **Plan and cost:** free while building
- **Needed by:** M01 (T014)
- **Lead time:** none

### P04 — GitHub repository
- [x] Provided
- **Kind:** account
- **Who:** you
- **Needed by:** M01 (T014)
- **Lead time:** none

### P05 — Resend account and API key
- [ ] Provided
- **Kind:** credential
- **Who:** you
- **Goes to:** `RESEND_API_KEY` in `.env.local`; later the Vercel project's secrets
- **Agent checks it with:** a test email to Resend's test address returns 200
- **Needed by:** M01 (T010)
- **Lead time:** none

### P06 — Sender domain verified in Resend
- [ ] Provided
- **Kind:** dashboard/DNS step
- **Who:** you (DNS access)
- **Needed by:** M01 (T010)
- **Lead time:** up to 48 h for DNS

## M03 — Launch & handoff

### P07 — Production domain
- [ ] Provided
- **Kind:** decision
- **Who:** you
- **Needed by:** M03
- **Lead time:** none
