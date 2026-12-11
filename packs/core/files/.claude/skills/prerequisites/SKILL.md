---
name: prerequisites
description: The pre-build checklist (docs/plan/PREREQUISITES.md) - everything agents can't do themselves, from accounts and API keys to MCP access, DNS steps and test resources - its format and rules, and how the Prepare step collects and checks every item before any building starts. Load in /plan-project, /plan-milestone, /adopt-project and /autopilot.
---

# Prerequisites

Like a client handing a project to an agency: **every** account, key, login, MCP access, sandbox, content input and blocking decision the project needs is provided and checked **before building starts**. Nothing is mocked that the owner could simply provide, and no task stops halfway on a missing key.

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
- **Kind:** account · credential · CLI login · MCP access · dashboard/DNS step · content · test resource · decision
- **For:** <what it enables, with the Tech.md § 4 row>
- **Who:** you | client | agent, once you log in
- **Account and billing:** <whose account it is, who pays>
- **Plan and cost:** <free tier is enough until launch | plan and price, needed from Mxx>
- **Steps:** 1. Sign up at <official URL>. 2. <…> 3. Copy the <key name>.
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
- **Not prerequisites:** what agents do themselves (installs, configuration, env example names, wiring, writing MCP configuration).
- **No secret values** in this file: names and where they go only.

## The Prepare step

After the plan is approved and the starter project is set up, `/plan-project` walks the owner through **every item, for every milestone**:

1. **Start now** items first, the same day: they wait on someone else.
2. Then in plan order. For each item: say what to do in one or two lines, with the official link, and what to send back ("done", or where the value now is). **The owner puts secret values into env files themselves**; agents never write or read them (AGENTS.md § 9). Agents add the names to the env example file.
   - **Name the file every time:** "copy `.env.example` to `.env.local` and put the values there; `.env.example` keeps names only, because it's committed" (use the project's file names from Tech.md).
   - **Values in the example file.** Agents may read the env example file. If it holds a real value (a key, a password, a URL with credentials), stop that item and tell the owner plainly: the example file is committed and is only a list of names; create `.env.local` now and move the values there; and rotate every secret that was in it, because it has been in a tracked file and in this session. Keep the example file out of every commit until it holds names only, then put the empty names back.
3. **The agent does its part** once the owner has done theirs: writes MCP configuration (`.mcp.json`) for a server the owner signed up for, links a CLI after the owner logs in, starts a local service (the template's `project-setup` skill says how for its stack). Never send the owner to another command for something the agent can do now.
   - **Ports taken by another project:** when a local service can't start because another project's service holds its ports, give this project its own port range in its config, commit it, and note the ports in Tech.md § 5. Never stop a service this project didn't start.
4. **Check each item** with its **Agent checks it with** command; tick it only when the check passes or the owner confirms (a "you confirm" item). Never print a secret.
5. **One restart, at the end.** An item that needs a restart of Claude Code (a new MCP server) is checked after the restart: `/plan-project` resumes at Prepare. Collect and check every other item first, write the configuration of every new MCP server, and only then ask for the restart, once for all of them. End the message with it as its own short block:

   ```markdown
   **Last step: restart Claude Code** (it loads the new connection to <server>)
   1. Quit Claude Code and open it again in this folder.
   2. Run `/mcp`, choose <server>, and sign in in the browser.
   3. Run `/plan-project`: it checks the connection, ticks <item> and moves on to how the tasks are planned.
   ```

   Never ask for the restart in the middle of the list, next to items still to do.

Building starts when every item is ticked. The owner may decide to start without an item that only a later milestone needs (a store review, a production plan): record it on the item as `Started without, <date>: needed before <Mxx>`, and `/autopilot` stops before that milestone if it's still unticked.

## Before any build

`/implement` and `/autopilot` check that every item the scoped tasks need is ticked; if one isn't, they stop before writing code and list it. An agent ticks an item only when its check passes or the owner confirms.
