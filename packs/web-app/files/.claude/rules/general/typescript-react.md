---
description: TypeScript, React and Next.js conventions for this stack—file naming, function declarations, env access, client boundaries, no route barrels
---

# TypeScript, React and Next.js

Adds to the `code-writing` and `simplicity` rules for this stack.

## Naming

Files and folders: **kebab-case**. React component exports: **PascalCase**.

## Function style

Named functions and components use **function declarations**. Arrow functions are for small inline pieces (callbacks, `map`/`filter`, one-line handlers):

```ts
export function calculateInvoiceTotal(invoiceLines: InvoiceLine[]) { ... }
export function UserCard({ user }: UserCardProps) { ... }
const activeUsers = users.filter((user) => user.isActive);

// Bad
const calculateInvoiceTotal = (invoiceLines: InvoiceLine[]) => { ... };
```

## Env

Read env only through `src/lib/env.ts` (see `env-vars` rule).

## Structure

| Avoid | Prefer |
| ----- | ------ |
| Route barrel (`*Route` / `*Content` / `*Section` that only fetch → one child) | Awaits + leaf in `page.tsx` |
| Global client wrapper for one route | Feature-local `"use client"` leaf |

- Extra structure is also justified by the Server/Client boundary, or by a Suspense island that owns its fetch.
- The client boundary is the minimum subtree: `"use client"` goes on the leaf that needs it.
