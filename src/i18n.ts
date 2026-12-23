import { updateSettings } from "@clack/prompts";

export type Language = "en" | "sr";
export const LANGUAGES: Language[] = ["en", "sr"];

let current: Language = "en";

export function language(): Language {
  return current;
}

/** Switches everything the CLI says from here on: called as soon as the owner picks a language, or the project has one. */
export function setLanguage(next: Language): void {
  current = next;
  // What the prompt library says by itself when a step is stopped.
  updateSettings({ messages: { cancel: t("Canceled", "Prekinuto"), error: t("Something went wrong", "Nešto nije u redu") } });
}

/**
 * One text in both languages, side by side, so neither is changed without the other. Texts are looked up when they
 * are shown: a constant made while the program loads would stay in English.
 *
 * Serbian here: Latin script, ekavian, *ti*, and never a form that tells the owner's gender ("fajlovi bez tvojih
 * izmena", not "koje nisi menjao"). File names, flags and commit messages stay in English.
 */
export function t(en: string, sr: string): string {
  return current === "sr" ? sr : en;
}

/** The Serbian noun after a number: 1 fajl, 2 fajla, 5 fajlova, 11 fajlova, 21 fajl. */
export function noun(n: number, one: string, few: string, many: string): string {
  const [last, lastTwo] = [n % 10, n % 100];
  if (last === 1 && lastTwo !== 11) return one;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
}

/** "3 files" / "3 fajla". */
export function files(n: number): string {
  return t(`${n} file${n === 1 ? "" : "s"}`, `${n} ${noun(n, "fajl", "fajla", "fajlova")}`);
}

/** Something with a name and a hint of its own (a pack, a stack, an extension), with its Serbian text under `sr`. */
export interface Named {
  label: string;
  hint?: string;
  sr?: { label?: string; hint?: string };
}

export function labelOf(item: Named): string {
  return t(item.label, item.sr?.label ?? item.label);
}

export function hintOf(item: Named): string | undefined {
  return item.hint && t(item.hint, item.sr?.hint ?? item.hint);
}
