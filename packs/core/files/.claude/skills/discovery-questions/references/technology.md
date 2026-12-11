# Technology, while it's open

Only for a new project without a template (`.specpilot/manifest.json` → `type` is null), while no technology row in `docs/constitution/Tech.md` § 1 is **Decided** (the "Kind of product" row from the shape step doesn't count). With a template, the technology is decided: never ask about it. In an adopted project, the code decides it: round 1 confirms what was found instead.

## Ask about needs and constraints, not about tools

A non-technical owner can't choose between frameworks, and shouldn't have to. Ask only what changes the choice, as category **G. Technology** in round 1:

- **Does anything have to be used, or avoided?** no · a language the team knows · a platform the client already pays for · a tool the owner refuses
- **Who will look after it later?** only agents and us · a developer on the client's team · an outside agency · the owner, with simple tools
- **Where must it run or be hosted?** anywhere sensible · a specific cloud or the client's servers · the users' own computers · a device on site
- **Running costs?** as low as possible, free tiers first · a small monthly budget · whatever the product needs · the client pays per use
- **Data location?** anywhere · the EU · a specific country · on the client's own servers

Don't ask what follows from the language (package manager, formatter, test runner): the planner picks them and lists them under "Already decided" so the owner can object.

## Then propose the stack in the plan

In `docs/discovery/foundation.md` (`project-foundation` skill), the planner proposes every piece with what it does for the owner, why this one, and the cost:

- **★ the most widely used, actively maintained option for this kind of project**, checked on the web today (release activity, official docs, current version), unless the owner's answers point elsewhere. Quote the reason.
- The checks: linter, formatter, type checker, test runner, build, and the one command that runs them all.
- The folder structure by feature, as a concrete tree in the technology's own terms (`folder-structure` rule).
- How changes are proven: one row per interface with its rung-2 tool (`proof-ladder` skill).
- Where agents read version-matched docs for the main libraries, and any MCP server that gives them (installed in setup when the owner agrees).

The owner approves it with the whole plan.
