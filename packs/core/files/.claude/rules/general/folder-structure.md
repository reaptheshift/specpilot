---
description: Always-on file placement in any technology—code grouped by feature, shared code apart, no imports between features, feature names from the plan
---

# Folder structure

The project's structure is recorded in `docs/constitution/Tech.md` § 2 **Folder structure**, in its technology's own terms. Follow it. While it isn't decided, planning proposes one by these principles; never improvise one in a task.

## Principles

- **By feature.** Everything for one business capability lives together: its screens or commands, logic, data access and tests, in one folder, module, package or app.
- **Shared when two or more features need it.** Until then it stays in the feature. Shared code without a domain (UI primitives, utilities) has its own place.
- **Features never import each other.** What two features need moves to the shared place. When the language has a tool that enforces boundaries, the checks run it; never switch it off to make an import pass.
- **Entry points stay thin.** Routes, pages, commands, `main` and handlers compose features; the logic lives in the feature.
- **Feature names come from the plan.** Never invent a feature or create empty feature folders ahead of the task that needs them.

## The same idea in different technologies

| Technology | By feature | Shared |
|---|---|---|
| Next.js | `src/features/<feature>/` | `src/components/`, `src/lib/` |
| Rust | `src/<feature>/` modules, or a crate per feature in a workspace | `src/common/` |
| Python | `<package>/<feature>/` | `<package>/core/` |
| Django | one app per feature | a `core` app |
| Flutter | `lib/features/<feature>/` | `lib/shared/` |
| Swift (iOS, macOS) | `Features/<Feature>/` | `Shared/` |
| Kotlin (Android) | `feature/<feature>/` | `core/` |

These are examples. Tech.md holds the project's real structure.

## Naming

Files and folders follow the language's conventions (`docs/constitution/Tech.md` § 3), one style across the project.
