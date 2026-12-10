# {{name}}

A Next.js + Supabase web app, built with [Specpilot](https://github.com/reaptheshift/specpilot): agentic, spec-driven development in Claude Code.

## Plan and build

Open the project in Claude Code and run:

```
/plan-project <what the app is, who it's for, what it must do>
```

Then `/plan-milestone M01` and `/autopilot M01`. `/plan-status` shows where the plan stands. The guide is in `docs/agents/specpilot/README.md`.

## Run it

```sh
cp .env.example .env.local      # then fill in the values
pnpm dlx supabase start         # local Supabase (needs Docker); prints the local URL and keys
pnpm dev                        # http://localhost:3000
```

## Checks

```sh
pnpm typecheck && pnpm lint && pnpm format:check && pnpm build
```
