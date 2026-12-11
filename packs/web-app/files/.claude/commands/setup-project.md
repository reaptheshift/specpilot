---
description: Refresh the Next.js + Supabase setup, or add what's missing to an app not created with create-specpilot
argument-hint: "[full|skills|supabase]"
---

Read and follow the `project-setup` skill at `.claude/skills/project-setup/SKILL.md` (it is user-only, so read the file rather than invoking it). Mode from arguments: full (default) | skills | supabase. Arguments: $ARGUMENTS

New projects get the app from `create-specpilot setup`, which `/plan-project` runs once the plan is approved, with these same steps and Specpilot's pinned versions; use this command to refresh a project or complete one created another way.

**Full** on a folder without an app: create Next.js (App Router) → pnpm → shadcn → Supabase → Prettier → ESLint boundaries → vendor skills → env stubs → ask before installing editor extensions → dual-cloud checklist.

If `package.json` already exists: refresh stack and skills; ask before major upgrades when product code is present.

Run only this skill's workflow.
