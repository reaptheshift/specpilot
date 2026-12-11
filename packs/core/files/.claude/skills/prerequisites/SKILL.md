---
name: prerequisites
description: The pre-build checklist (docs/plan/PREREQUISITES.md) - everything agents can't do themselves, from accounts and API keys to MCP access, dashboard and DNS steps, permissions and test resources - its format and rules, the step-by-step guides the owner follows (docs/plan/guides/), and how the Prepare step collects and checks every item before any building starts. Load in /plan-project, /plan-milestone, /adopt-project and /autopilot.
---

# Prerequisites

Like a client handing a project to an agency: **every** account, key, login, MCP access, permission, sandbox, content input and blocking decision the project needs is provided and checked **before building starts**. Nothing is mocked that the owner could simply provide, and no task stops halfway on a missing key. Once a run starts, it asks the owner nothing: whatever it would have asked is an item here.

## The checklist: docs/plan/PREREQUISITES.md

Written by `/plan-project` with the plan, from Tech.md § 4, the services in Tech.md § 1, the foundation, the milestones and discovery (who owns accounts and pays). `/plan-milestone` adds what its tasks need.

```markdown
# Prerequisites: <Project>

Everything agents can't do themselves: accounts, credentials, CLI and MCP logins, dashboard and DNS steps, content, test resources and decisions. Every item is provided and ticked before building starts (the Prepare step of /plan-project). Agents check the ticks before they start.

**Provided:** 0 of <n> · **Next:** P01–P05 for setup and M01

## Start now (long lead time)
- P04 Sender domain verified: DNS changes can take up to 48 h
- P09 Payment provider account approved: identity verification takes days

## M01 — <Name>

### P01 — <Service> account and API key
- [ ] Provided
- **Kind:** account · credential · CLI login · MCP access · dashboard/DNS step · permission · content · test resource · decision
- **For:** <what it enables, with the Tech.md § 4 row>
- **Who:** you | client | agent, once you log in
- **Account and billing:** <whose account it is, who pays>
- **Plan and cost:** <free tier is enough until launch | plan and price, needed from Mxx>
- **Steps:** 1. Sign up at <official URL>. 2. <…> 3. Copy the <key name>. (Or, for anything longer: **Guide:** [P01 <name>](guides/P01_<slug>.md))
- **Goes to:** `<ENV_NAME>` in <env file>; later <preview and production secrets>
- **Agent checks it with:** <a command or an MCP call that proves it works without printing the value, or "you confirm">
- **Needed by:** M01 (<task IDs, added by /plan-milestone>)
- **Lead time:** none | <how long and why>
<!-- verified: <URL>, <date> -->
```

Rules:
- **Complete:** every external service gets its account item; every key, login, MCP server that needs access, dashboard or DNS step, local tool the owner must install (Docker for a local database, for example), content input (copy, photos, legal details), test resource (test cards, test lists, a test phone) and blocking decision (domain name, brand assets) gets an item. An account that already exists is still listed, so its agent check runs.
- **One sitting per item.** Split a step with a waiting time (domain verification, KYC, app review, certificates) from the account it belongs to, and list it under **Start now**.
- **Ordered by first need:** one section per milestone in plan order; an item several milestones need sits under the first. IDs `P` + 2 digits, never reused.
- **Steps and URLs verified on the web.** If you can't confirm a sign-up flow, write `TBD` and ask; never invent one.
- **Ask only for what is really needed.** Before asking for a credential, check what the tool needs at the version the project pins: its `--help` and any agent guidance it ships (`supabase skill display`, for example). A password the CLI doesn't need is not an item.
- **Not prerequisites:** what agents do themselves (installs, configuration, env example names, wiring, writing MCP configuration).
- **No secret values** in this file: names and where they go only.
- **Names in the example env file now.** When an item puts values into an env file, add its names (empty) to the env example file in the same change that adds the item, so the guide can say "copy these lines" and the owner never types a name.
- **Permissions.** Agents work in auto mode within `.claude/settings.json` (and `.claude/settings.local.json`). Every command a task, a verifier or the staging deploy must run against an outside system (a deploy, a database change, a secret, a DNS record) is checked there when the item list is written. A command that is denied or that asks becomes a **permission** item: what it does, on which target, and the narrowest rule that allows it (the template's own tool where one exists, such as `node .claude/tooling/supabase-staging.mjs`, rather than the raw command). Agents change the settings file at Prepare after the owner agrees; it takes effect in a new session, so it shares the one restart at the end. Production, force-pushes and anything that deletes stay asked.
- **Decisions answered while planning are provided.** A decision or approval the owner gave in a question round is written as a ticked item that quotes where it was given: `- [x] Provided (2026-12-11: your answer in M02 planning, O02 question 4: a)`. It is never asked again.
- **Standing approvals for staging.** An approval for agents to change a shared, non-production system (each verified milestone's database changes and functions going to staging) is asked once, as a standing rule, written in Tech.md § 5 **Deploy**, and holds for every later milestone until the owner changes it. Production never gets a standing approval.

## Guides

An item whose steps are more than signing up and copying a value (a dashboard with several settings, DNS records, a hook, an app review) gets a guide: `docs/plan/guides/P15_<slug>.md`, linked from the item's **Steps**. The guide is for the owner, who may never have seen the service: plain words, no unexplained jargon, nothing to look up elsewhere.

```markdown
# P15 — <What the owner sets up, in plain words>

**Takes:** about 10 minutes · **Needs:** <the account, the project, a file open> · **Needed by:** <tasks or the staging deploy>

## What this is and why
<Two to four sentences: what the setting or service does, why this project needs it (the decision and where it was made), and the option not chosen with the reason, in one line ("Not SMTP with dashboard templates: one template can't carry each customer's logo").>

## Before you start
- <Which account and which project: "the **Acme Staging** project, not Acme Production">
- <What to have open: the env file, the dashboard page>

## Part 1 — <Page or area>
1. <One action per step, with the exact label in bold: click **Authentication**, then **URL Configuration**.>
2. <What is already selected and what to change it to: "**Hook type** opens on **Postgres**: switch to **HTTPS**".>
3. <Where a value goes, as a block to copy, names already in the example env file:>
   ```
   SEND_EMAIL_HOOK_SECRET=
   ```
**You'll see:** <expected warnings or notices, and that they're fine: "a warning that the expiry is longer than recommended: save anyway".>
**Done when:** <what the screen shows afterwards: "reload: the switch is still off".>

## Part 2 — …

## If something looks different
Dashboards get renamed. Send a screenshot of what you see, and the agent finds the matching item with you.
```

Rules:
- **Labels from the official docs**, with the doc URL in a `<!-- verified: … -->` line. Where the docs don't give a label or a default, say so in the step ("the button may be called **Add hook**") instead of inventing one.
- **Every setting explains itself** in half a line: what it does in this project, not what it is in general.
- **One part per page or sitting**, at most about six steps each, so the owner can do one part and say "done".
- **Values never go in the guide**: names, where they go, and the block to copy.

## The Prepare step

After the plan is approved and the starter project is set up, `/plan-project` walks the owner through **every item, for every milestone**:

1. **Start now** items first, the same day: they wait on someone else.
2. Then in plan order. For each item: say what to do in one or two lines, with the official link, and what to send back ("done", or where the value now is). An item with a guide is walked through **one part at a time**: give the part's steps, wait for "done" or a screenshot, check what can be checked, then the next part. Answer questions about why from the guide's first section; if the owner asks something it doesn't cover, add the answer to the guide. **The owner puts secret values into env files themselves**; agents never write or read them (AGENTS.md § 9). Agents add the names to the env example file.
   - **Name the file every time:** "copy `.env.example` to `.env.local` and put the values there; `.env.example` keeps names only, because it's committed" (use the project's file names from Tech.md).
   - **Values in the example file.** Agents may read the env example file. If it holds a real value (a key, a password, a URL with credentials), stop that item and tell the owner plainly: the example file is committed and is only a list of names; create `.env.local` now and move the values there; and rotate every secret that was in it, because it has been in a tracked file and in this session. Keep the example file out of every commit until it holds names only, then put the empty names back.
3. **The agent does its part** once the owner has done theirs: writes MCP configuration (`.mcp.json`) for a server the owner signed up for, links a CLI after the owner logs in, starts a local service (the template's `project-setup` skill says how for its stack). Never send the owner to another command for something the agent can do now.
   - **Permission items:** change `.claude/settings.json` as agreed, commit it, and include it in the one restart at the end.
   - **Ports taken by another project:** when a local service can't start because another project's service holds its ports, give this project its own port range in its config, commit it, and note the ports in Tech.md § 5. Never stop a service this project didn't start.
4. **Check each item** with its **Agent checks it with** command; tick it only when the check passes or the owner confirms (a "you confirm" item). Never print a secret.
5. **One restart, at the end.** An item that needs a restart of Claude Code (a new MCP server, a changed permission) is checked after the restart: `/plan-project` resumes at Prepare. Collect and check every other item first, write the configuration of every new MCP server, and only then ask for the restart, once for all of them. End the message with it as its own short block:

   ```markdown
   **Last step: restart Claude Code** (it loads the new connection to <server>)
   1. Quit Claude Code and open it again in this folder.
   2. Run `/mcp`, choose <server>, and sign in in the browser.
   3. Run `/plan-project`: it checks the connection, ticks <item> and moves on to how the tasks are planned.
   ```

   Never ask for the restart in the middle of the list, next to items still to do.

Building starts when every item is ticked. The owner may decide to start without an item that only a later milestone needs (a store review, a production plan): record it on the item as `Started without, <date>: needed before <Mxx>`, and `/autopilot` stops before that milestone if it's still unticked.

## Before any build

`/implement` and `/autopilot` check that every item the scoped tasks need is ticked, and that every command they and the staging deploy will run is allowed; if not, they provide what's missing with the owner in the same session, all of it in one message, before writing code (the Prepare step). An agent ticks an item only when its check passes or the owner confirms.
