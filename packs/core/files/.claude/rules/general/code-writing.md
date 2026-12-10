---
description: Code quality in any language—small files with one job, clear names, small functions, comments for intent, errors, secrets, ask first
---

# Code writing

## Small files, one job

- One responsibility per file. Around **300 lines** is the signal to split it by responsibility; past that, split it or say in your report why not. Generated files, fixtures and data files don't count.
- Never pile a feature into one file. A long file is hard for people to review, test and debug, even when an agent finds it convenient.

## Structure

Separate larger logic into blocks, one block = one step: validate → prepare → execute → respond → handle errors. A function does one thing; one that needs comments to explain its parts wants splitting.

## Naming

Use specific names that say what a thing is or does. Avoid `data`, `item`, `thing`, `result`, `temp`, `value`, `manager`, and abbreviations a reader has to decode. Prefer purpose-stating names (`userPaymentInstructions`, `validatedTaxObligation`).

Follow the language's own casing conventions for names, files and folders (`docs/constitution/Tech.md` § 3), one style across the project.

## Comments

Comment **intent** where it isn't obvious from the names. Never restate the code. No commented-out code.

## Errors

Handle an error where something can be done about it; otherwise pass it on with context. Never swallow one silently. Messages a user sees say what happened and what to do next.

## Secrets and configuration

Secrets and environment-specific values come from the environment, read in one place (`docs/constitution/Tech.md`). Never in code, logs, tests or commits.

## Ask first

If it's unclear, risky, or incomplete, **ask first**. For larger features, outline the blocks, risks, and open questions before coding.
