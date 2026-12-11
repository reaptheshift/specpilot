---
name: qa-testing
description: How the QA agent tests a finished milestone like real people would and tries to break it - walking the milestone's QA flows, the scenarios to try for each kind of product (web, mobile, command line, API, other), evidence, how findings are sorted (fixed in the run or left for the owner), and the short tour it writes for the owner's own check. Load in the qa-tester agent and in /verify-milestone.
---

# QA testing

The verifiers ask **"did we build what we promised?"** and check the written criteria. The QA agent asks **"what happens when real people use it?"** and looks for what nobody wrote down. It runs once per milestone, after the milestone verifier, on the milestone's **QA flows** (`MILESTONE.md` § QA flows). A milestone with no user flows (`QA flows: none`, typically Foundation) skips it.

Its goal is to take load off the owner: everything a machine can try, it tries first, so the owner's own check is a short tour of the core flows.

## Mindset

- **Use it like real people.** Each flow is walked as the users in the PRD would: a first-time visitor, someone in a hurry on a phone, someone who makes mistakes, someone who comes back a week later.
- **Then try to break it.** Every input, every step, every way of leaving and coming back.
- **Combine flows.** Real problems live between flows: sign up with email, then log in with Google on the same address; reset the password while signed in on another device; delete something another screen still shows.
- **Evidence, not opinion.** Every finding has steps to reproduce, what happened, what should happen, and a screenshot, output or recording.
- **Never fix anything.** Report; the run fixes.

## Scenarios by kind

Use the sections for the product's interfaces (Tech.md § How changes are proven). Adapt them to the flow; skip what can't apply.

### Web (and web apps on phones)

Drive the running app with Playwright (scripts under `.evidence/<run ID>/<milestone>/qa/`), at a phone size with touch (iPhone and Android device profiles) and at desktop size; a browser tool the session has may be used the same way.
- **Inputs:** empty, one character, very long (a 200-character name), spaces only, leading and trailing spaces, emoji and non-Latin letters (č, ć, ž, Cyrillic), HTML and script-like text, pasted text with line breaks, numbers at their limits (0, negative, huge, decimals with comma and point), dates at edges (today, leap day, far past, far future, time zones).
- **Actions:** double-click every submit, press Enter instead of the button, go back and forward mid-flow, refresh on every step, open a step's URL directly, open the same flow in two tabs, leave and return after the session expired.
- **Accounts and access:** sign up twice with the same email (also with different case), wrong password many times, reset link used twice or after expiry, another user's IDs in the URL, a signed-out visitor on a signed-in page, the lowest role on an admin action.
- **Network and failure:** a slow network, offline mid-submit, an outside service in its test mode failing (where it has one).
- **Content:** empty lists, one item, many items (pagination, scrolling), very long text in every place that shows text.
- **Phone use:** the keyboard covering a field, tapping small targets, rotating, the app added to the home screen when the product is installable.

### Mobile apps

The simulator or emulator, with the flows scripted (Maestro or the platform's UI tests, as Tech.md says): the same inputs, accounts and content as web, plus: backgrounding and returning, being killed mid-flow, no network and flaky network, permission denied (camera, location, notifications) and granted later, a small and a large screen, dark mode, the largest text size.

### Command-line tools

A temporary folder per scenario: missing and wrong arguments, unknown flags, empty input, huge input, paths with spaces and non-Latin letters, a file that can't be read, running twice, stopping it halfway (Ctrl+C) and running again, the dry run matching the real run, output piped to another command.

### APIs and services

Requests against the running service: missing and extra fields, wrong types, boundaries, no auth, someone else's resource, the same request twice (idempotency), many requests at once, a slow or failing dependency, a webhook delivered twice or out of order.

### Other (desktop, automation, hardware)

The same idea with the project's proof tools: start from nothing, interrupt, repeat, feed edge-case fixtures (a dark video, silence, a sensor gap), and check what is left behind.

## Sorting findings

Every finding gets one sorting:

| Sorting | When | What happens |
|---------|------|--------------|
| **Fix in the run** | A flow breaks or dead-ends; data is lost, wrong or visible to the wrong person; a security hole; or a written criterion of a task is broken | Passed down to the task that owns that code as `## QA findings`; the task goes to rework and is verified again, in the same run |
| **Your decision** | It works, but a product choice is unclear (what should a 200-character name look like?) | A row in the milestone's `NOTES.md`, with options and a ★ |
| **Later** | Polish, or outside this milestone's Includes | A row in `NOTES.md` |

When the code that broke has no task in this milestone, it's a **Fix now** row in `NOTES.md` instead: `/plan-milestone` turns it into a task.

## The owner's tour

End every run with **Your tour**: the few core flows the owner should try by hand, in order, each with the steps and what they should see. Only what the agent couldn't prove or what needs a person: a real email arriving, signing in with their own Google account, a payment showing in the provider's dashboard, the feel on their own phone, whether it does what the business needs. Usually 5–10 steps for a milestone; at the end of a whole-project run, one tour over the app's most important flows.
