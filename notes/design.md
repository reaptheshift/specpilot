# Notes: design in the workflow (to discuss)

Temporary working notes (2026-12-10). The owner wants to discuss this later; nothing here is decided or built. Not shipped (`notes/` isn't in `package.json` → `files`).

## Decided (2026-12-22)

- **Discovery asks about design in every project people look at:** in the intake ("do you have a design, or sites you like?"), then `product.md` § Design or the website's own questions. Built.
- **The owner will write the design principles,** one set per template and one for projects without a template. Not written yet: don't invent them. Where each goes:

  | For | File | Now |
  |---|---|---|
  | No template (and the base for all) | `packs/core/files/.claude/skills/design-quality/SKILL.md` | The rules against the generated look |
  | Website | `packs/website/files/.claude/skills/site-design/`, `rules/design-system.md` | The process, from a design or without one |
  | Web app | a new skill in `packs/web-app/files/.claude/skills/` | Nothing of its own: `design-quality` and the vendor skill `web-design-guidelines` |

## The owner's thinking

- **When to ask about design is tricky.** Many projects have no front end (a backend, a CLI, a library), so "do you have a design?" can't be a fixed question.
- **No design →** anti-AI-look rules (drawn from what's publicly known about good design: principles, not animation tricks), as skills and rules. For web apps, lean on shadcn/ui's own theming (pick a theme and colors that match) as the first version. An agent that designs UI for you is for the future.
- **A design (or design system) is provided →** a different path: first build the design system (tokens, colors, buttons, components, responsive and correct), then the features. Sources: the Figma MCP, plain HTML files (for example from Claude), images. The design is also useful in discovery: images explain the project.
- **Agents:** maybe the existing implementer, verifiers and orchestrator can build and verify the design system too, rather than new agents.
- **The owner has their own system for building design systems for web apps**, to be brought in. Mobile: not now.

## What already exists (checked in the packs, 2026-12-10)

- `packs/core/files/.claude/skills/design-quality/SKILL.md` (38 lines): Miksadev's rules against the generated "AI design" look (edge accent bars, borders everywhere, lazy gradients, default fonts, oversized type), from real client feedback. It says the project's own design reference (Figma, brand guide, screenshots) always wins. Loaded by the implementer and rework for UI tasks, and by verifiers.
- Discovery round 1, question 15: **Design source?** Figma provided · we design it · adapt a template · existing design system. It's in the default (web) question bank, so it's asked for every project, including ones without a UI.
- `/plan-milestone`: UI tasks load `design-quality`; for a site with a visual identity it plans a **visual pass** task after the first pages exist.
- `/plan-project` M01 Foundation: "for a project with a UI: base layout, design tokens and shared components".
- The template installs the vendor skill `web-design-guidelines` (vercel-labs/agent-skills) and shadcn/ui (with its theming through CSS variables).
- Verification: the UI check (screenshots at breakpoints) and `design-quality` in the verifiers. Nothing compares the build against a provided design yet.
- **Not there:** the Figma MCP isn't mentioned in any workflow file (only the template's staged `ui-qa` agent says "figma"); no design-system skill; no place in `docs/` for design inputs.

## My take, for the discussion

1. **When to ask:** tie it to the interfaces. Step 3 (see `no-template-projects.md`) adds "what it is" to discovery, and the proof ladder already records one row per interface. Ask the design questions only when the project has an interface people look at, right after that is known; skip them for a CLI, an API or a library. The same branch works for template projects (always a UI).
2. **No design:** keep `design-quality` as the base. It's already the anti-AI-look rule set, written from experience. Add a short theming step for the web template: choose a shadcn theme or base color and the brand colors in discovery, record them as tokens, and let a visual pass refine. Public design principles can inform our own wording; copying someone's published rules needs their license checked first.
3. **A design is provided:** a **design system milestone** right after Foundation (or inside it): tokens → primitives → composites → page shells, each verified against the design. Inputs go to `docs/design/` (exported frames, HTML, images, links) and are read in discovery too. With the Figma MCP, agents can read frames, variables and screenshots directly. Proof: rung 2 of the proof ladder becomes "screenshot of the build next to the design frame", judged by the verifier; your look at it is rung 3.
4. **Agents:** the existing implementer and verifiers can do it with a `design-system` skill that sets the order, the token rules and the Definition of Done. A new agent only once there's work they can't do: designing from nothing.
5. **Your own system for web apps** becomes that skill (or the web template's version of it) once you write it down.

## Open questions

- Which projects count as "has a UI"? (A CLI with a terminal UI? An admin page on an API?)
- No design: does discovery ask about the brand (colors, logo, feel), or does the first visual pass propose and you react?
- Design provided: which sources first? Figma MCP, HTML exports, images; all three?
- Where does the design system live in the plan: inside M01 Foundation, or its own milestone?
- Your web design-system method: when can it be written down as a skill?
