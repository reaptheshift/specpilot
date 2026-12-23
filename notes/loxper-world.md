# Notes: the Loxper rename, the crew and the world (handoff)

Working notes (2026-12-21), for the next session. Not shipped (`notes/` isn't in `package.json` → `files`). **Nothing below is committed yet** (about 80 changed or new files on `main`).

## Done today

- **Rename Specpilot → Loxper** (`create-loxper` 0.6.0): `src/brand.ts` holds every name; Specpilot projects are recognised everywhere and moved over by `update` (`findProject`, `scanLegacy`, `migrateLegacy`, `MOVED_PATHS`); `forwarder/` is the last `create-specpilot`. Tests: `test/migrate.test.mjs`, `test/forwarder.test.mjs`.
- **The crew** (names chosen by the owner, final): **Sveta** (orchestrator, he; from *svet*, the world; his clean-end word is "Mir."), **Rade** (implementer), **Toma** (verifiers; *neverni Toma*), **Vida** (QA agent, she), **Spasa** (reworker; from *spasiti*). Defined once in `packs/core/files/.claude/skills/crew/SKILL.md`; each agent file has a short "Your voice" section and a `says:` line in its return block; Sveta speaks in every main-session command. Numbers are plain: Rade 1, Rade 2 (Roman numerals read as kings in Serbian).
- **The world**: `plan-view` `/world` (`world*.js`, `world.html`, `world.css`; tests in `test/world.test.mjs`). Top-down 8-bit map built from the plan, the owner's character, dialogue, three views, Demo and Live.
- **README** rewritten (Meet the crew, The world, Coming from Specpilot); hero `assets/loxper.png` drawn with the world's art by `assets/make-hero.mjs`.
- `pnpm test` (54) and `pnpm test:e2e` (12) pass.

## Tomorrow (the owner's agenda)

1. **Improve the overall look and feel of the scenery, and its logic.** Known rough edges: the robots are small and easy to miss (the dock is off-screen on arrival); speech bubbles can cover the lot above them; robots fade back to the dock instead of walking; numbers follow task order, so a robot's number can change mid-run; lots of empty space on the right and bottom of the map; the archive and the yards feel spread out; lots are plain rock slabs until built. Not tried in Firefox, Safari or on Windows.
2. ~~**Change how Loxper is started.**~~ Done 2026-12-22: no template question, `/plan-project` recommends the start (`CLAUDE.md` → Decisions).
3. **The game:** a separate agent designs and builds it on the branch `game` (worktree `../specpilot-game`); its note is `notes/game.md` there.

## Open for the owner

- Publish `create-loxper` first, then `forwarder/`, then deprecate old `create-specpilot` versions (never unpublish). Rename the GitHub repo.
- Commit today's work (one commit or several).
