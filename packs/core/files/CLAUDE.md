# Project guidance

@AGENTS.md

## Stack

This project uses Specpilot without a template: it can be built with any language or framework.

- `docs/constitution/Tech.md` is the source of truth for how it's built: the technologies and versions, how to install, run and build it, the checks that must pass, the folder structure and how a change is proven.
- Until Tech.md says so, nothing about the technology is decided. Don't assume a language, framework, package manager or folder layout: `/plan-project` (a new project) or `/adopt-project` (an existing one) decides it with the owner.
- Run the checks Tech.md lists, with the exact commands it gives, before calling any work done. Prove what users see or use as Tech.md § 5 **How changes are proven** says (`proof-ladder` skill).

## Always-on principles

Follow `.claude/rules/general/`: `code-writing` (small files with one job, clear names), `simplicity` and `folder-structure` (code grouped by feature).

**The project's own rules win.** Once the plan is approved, `/plan-project` writes `.claude/rules/project/`: the structure (surfaces, where code lives, what may import what) and the chosen technology's rules. Where they differ from the general rules, follow them.

## Two processes

| Work | Process |
| ---- | ------- |
| Small fix or one-off change | Just ask; run the checks Tech.md lists |
| Large or risky work: many tasks, money, legal rules, the data model | Spec-driven workflow: `/plan-project`, `/plan-milestone`, `/autopilot`, then verification and manual QA in the order the milestone's mode defines |

The spec-driven workflow's rulebook is `AGENTS.md` § **Spec-driven workflow**. Its **Project-specific notes** win over the command and agent files.
