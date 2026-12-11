# DB: <Project>

> Data orientation: what each table, bucket, function and scheduled job is for, the rules that must hold, naming and migrations. Where the stack generates exact structure (types, schema dumps), this file points at it instead of repeating it.
> Part of the project's constitution, with [PRD.md](PRD.md) and [Tech.md](Tech.md).

**Status:** 🟡 Template — `/plan-project` fills it from discovery · **Schema version:** <latest migration, or "none yet"> · **Last updated:** <date>

## Where exact structure lives

<The generated types file and any schema dump, or "nothing generated yet".>

## Keeping this current

A change to tables, columns, policies, functions, triggers, buckets or scheduled jobs is finished only when the same task has applied the migration locally, regenerated the generated files, and updated this document.

## 1. Tables and columns

### Core tables

<A Mermaid `erDiagram` of the core tables known at planning time: what the product stores, the key fields, how they connect. Drawn by `/plan-project`, marked "draft: columns are settled per milestone".>

### Tables

| Table | What a row is | Owner / access |
|-------|---------------|----------------|
| TBD | | |

### Rules the generated files cannot tell you

- TBD

## 2. Relationships

<Which table points at which, and what happens on delete.>

## 3. Indexes and constraints

<Uniqueness and lookups that matter, and why.>

## 4. Naming rules

- Tables and columns: snake_case, plural table names.

## 5. Migrations and seed data

<Where migrations live, how they are applied locally, staging and production, and what the seed contains.>

## 6. Row-level security and access

<Who can read and write what. Every exposed table has RLS.>

## 7. Functions, triggers and schedules

| Name | Kind | What it does | Called by |
|------|------|--------------|-----------|

## 8. Storage

| Bucket | What it holds | Access |
|--------|---------------|--------|

## Open questions

- TBD
