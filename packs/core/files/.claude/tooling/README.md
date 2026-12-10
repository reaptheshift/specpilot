# UI check tooling

A ready implementation of the UI check contract in `.claude/skills/ui-verification/SKILL.md`. It is framework-agnostic: it only needs a running site at a base URL. The M01 Foundation task that sets up UI tooling copies it in instead of writing one from scratch.

## Install (done by the agent in M01)

1. Copy `ui-check.ts.txt` and the `ui-check/` folder into the project's `scripts/`, and drop the `.txt` suffix from every file (`ui-check.ts`, `ui-check/*.ts`, `ui-check/fixtures/*.html`). The suffix keeps these files inert inside `.claude/`, so the project's type check, linter and test runner don't pick them up before Playwright is installed.
2. Add the dev dependencies (check the current versions on npm first, per AGENTS.md § 8): `@playwright/test`, `@axe-core/playwright`, `vitest` (for its own tests), `@types/node`.
3. Add the script: `"ui-check": "node scripts/ui-check.ts"`. It runs on Node's built-in TypeScript type stripping (Node 22.18 or later; it was built on 22.23). Relative imports carry the `.ts` extension, so the type checker needs `"allowImportingTsExtensions": true` (and `"erasableSyntaxOnly": true` keeps the code strippable) in `tsconfig.json`.
4. Once per machine: `pnpm exec playwright install chromium`.
5. Make sure the unit test runner picks up `scripts/**/*.test.ts` (the tool's own tests launch Chromium against the fixtures in `ui-check/fixtures/`).
6. Add `.evidence/` to `.gitignore` and add the UI check row to `docs/constitution/Tech.md` § Checks.

## Usage

```sh
pnpm ui-check --base-url http://localhost:4321 --routes /,/about --set core --out .evidence/<run>/<ID>
```

Writes `<route-slug>@<w>x<h>.png` (full page) per route × viewport and `report.json`. Exit codes: **0** no Blocker and no Major, **1** at least one Blocker or Major (`report.json` is still written), **2** usage error or the base URL can't be reached (no report).

The breakpoint sets live in `ui-check/viewports.ts` and match the skill.
