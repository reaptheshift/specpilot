---
description: Prefer readable, minimal structure—no extra layers without a clear need
---

# Simplicity

Optimize for clarity. Use the simplest structure that correctly solves the problem. Don't add architecture "for later."

## Default posture

- Prefer obvious over clever
- Colocate by owner until a second consumer exists
- Delete unused files, empty folders, and dead code with the change
- No code for imagined needs: options, plugin points or generic layers nobody asked for
- A wrapper or abstraction must earn its keep

## Avoid overstructure

| Avoid | Prefer |
| ----- | ------ |
| A folder or module that wraps one small thing | Inline it in the parent |
| A pass-through layer that only forwards a call | Call the target directly |
| An abstraction used once, because it "might be reused" | Duplicate until the second use |
| Global setup that only one feature uses | Keep it in that feature |

## When extra structure is justified

Add a layer only when at least one is true:

1. Two or more call sites need the same behavior
2. Real variation exists and configuration reduces duplication
3. The framework or platform requires it
4. Extracting a heavy part keeps an entry point (a page, a command, `main`) scannable

## Checklist

1. Can this be inlined without hurting readability?
2. Is anything global that only one feature uses? → move it local
3. Orphan files, unused types or dead code? → remove them
