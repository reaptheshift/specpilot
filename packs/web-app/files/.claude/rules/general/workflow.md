---
description: Which process to use, staged validation, feature-doc hub updates, and env/branch promote discipline
---

# Workflow (staged validation)

Full validation is never mandatory after every change. Preferences: `.claude/validation-preferences.yaml`. Shared agent rules: `.claude/conventions.md`.

## Which process

- Small fix or one-off change → just do it; Stage B checks.
- One feature that fits a session or two → the stages below.
- Large or risky work (many tasks, money, legal rules, the data model) → the spec-driven workflow in `AGENTS.md` § **Spec-driven workflow**: plan in `docs/plan/`, build with `/autopilot` on the working branch (`AGENTS.md` → Project-specific notes → Git: `main` until the first public release, then `stage`), then verification and manual QA in the order the milestone's mode defines. Run Stage C on the milestone after its manual QA; its scope is the changes since the milestone's `Approved at` revision.

## Stages

**A — before implementing** new features/pages/integrations: run `planner` (feature mode), get approval, then `planner` (plan mode) for non-trivial work. Load only relevant skills.

**B — while implementing:** lightweight checks from preferences (lint + typecheck via `reviewer`). `security-auditor` / `tests` (run, no E2E) only when their triggers apply. Never E2E, ui-qa, or compliance during construction.

**C — after user manual test:** `orchestrator` recommends the minimum set. User chooses recommended / selected / full / skip. On FAIL: fix and resume only failed + affected agents. Orchestrator always writes the report to `pipeline-reports/`.

When a feature is **done** (accepted or merged to the working branch): update `docs/features/<slug>/README.md` per the `feature-docs` skill (purpose, layout, entry points, links)—even if the user asked mainly for code.

## Promote & deploy

Env order: **local → staging → production** (see `env-vars` rule). Never promote straight to production. Git/branch policy: preferences + `git-agent` (early `main` OK; split `staging` before real prod hosting).

## Hard rules

- Missing tool/credential ⇒ `tool_not_available` — never fabricate a pass
- Destructive git/deploy/migration needs explicit approval (`git-agent` confirms each step)
- Typing `/autopilot` or `/qa` approves the commits those commands make (on the working branch; never on `main` once it's live); they never push or merge
- a11y is advisory in the staged workflow unless preferences say otherwise (the spec-driven UI check has its own rule in `AGENTS.md`)
- Commands run exactly the named agent/mode

## Skip validation

Guidance-only edits under `.claude/`, `CLAUDE.md` (unless asked). Question-only / read-only requests.
