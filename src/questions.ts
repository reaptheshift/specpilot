import type { Pack } from "./packs.js";

export interface QuestionOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
  recommended?: boolean;
}

export interface Question {
  id: string;
  flag: string;
  message: string;
  kind: "select" | "multiselect" | "text";
  options?: QuestionOption[];
  default: string;
  note?: string;
}

export const DEFAULT_DIR = "my-app";

export function typeOptions(types: Pack[]): QuestionOption[] {
  return types.map((t) => ({
    value: t.id,
    label: t.label,
    hint: t.status === "available" ? t.hint : "coming soon",
    disabled: t.status !== "available",
  }));
}

export function stackOptions(type: Pack): QuestionOption[] {
  return (type.stacks ?? []).map((s) => ({
    value: s.id,
    label: s.label,
    hint: [s.recommended ? "recommended" : "", s.status === "available" ? s.hint : "coming soon"]
      .filter(Boolean)
      .join(" · "),
    disabled: s.status !== "available",
    recommended: s.recommended,
  }));
}

export function defaultStack(type: Pack): string | undefined {
  const usable = (type.stacks ?? []).filter((s) => s.status === "available");
  return (usable.find((s) => s.recommended) ?? usable[0])?.id;
}

/**
 * The questions as data, for an agent that asks the user itself and then runs the CLI with flags
 * (`create-specpilot --questions`). The interactive prompts ask the same things in the same order.
 */
export function questionsForAgents(types: Pack[], version: string) {
  const available = types.filter((t) => t.status === "available");
  const extensions = available.flatMap((t) => t.editorExtensions ?? []);
  const questions: Question[] = [
    {
      id: "type",
      flag: "--type",
      message: "What are we building today?",
      kind: "select",
      options: typeOptions(types),
      default: available[0]?.id ?? "",
      note: "Options with disabled: true are coming soon: show them to the user, but they can't be picked.",
    },
    {
      id: "stack",
      flag: "--stack",
      message: "Which stack?",
      kind: "select",
      options: available.flatMap(stackOptions),
      default: available[0] ? (defaultStack(available[0]) ?? "") : "",
      note: "Only one stack exists today; tell the user it's the recommended and only option rather than asking.",
    },
    {
      id: "directory",
      flag: "<directory> (first argument)",
      message: "What should the project folder be called?",
      kind: "text",
      default: DEFAULT_DIR,
      note: "A new or empty folder, created next to where the command runs. Lowercase letters, digits, '-', '_' or '.'. It becomes the package name and the user's own git repository.",
    },
    {
      id: "extensions",
      flag: "--extensions",
      message: "Install the recommended VS Code extensions?",
      kind: "multiselect",
      options: extensions.map((e) => ({ value: e.id, label: e.label, hint: e.hint })),
      default: "all",
      note: "Recommend all of them. Answer 'all', 'none', or a comma-separated list of ids. They install into VS Code when it's found; the project always gets .vscode/extensions.json, so VS Code suggests them anyway.",
    },
  ];
  return {
    tool: "create-specpilot",
    version,
    instructions: [
      "Ask the user each question below in order, one at a time, showing the options with their hints.",
      "Then run, from the folder where the project should be created:",
      "  npx create-specpilot@latest <directory> --type <type> --stack <stack> --extensions <all|none|ids> --yes",
      "It runs without prompts, prints one line per step and takes about 1-3 minutes. It needs Node 20.12+, pnpm and git.",
      "The stack is fully set up and recorded as decided (Next.js, Supabase, shadcn/ui, the folder structure, rules and skills), so don't ask the user about technologies here: /plan-project covers the product, the data and any outside services.",
      "When it finishes, relay its warnings, then tell the user to open the project folder in VS Code with Claude Code and run /plan-project followed by a description of their app.",
    ],
    questions,
    existingProject: [
      "To add Specpilot to a project that already exists (when the user says adopt, add Specpilot to this project, or similar), don't ask the questions above. Instead:",
      "1. In the project's root folder, run: npx create-specpilot@latest detect --json. It changes nothing. Show the user what it found (profile) and how Specpilot fits (fit.summary and fit.notes).",
      "2. If fit.level is \"unsupported\", stop and tell the user fit.summary. Otherwise make sure the git working tree is clean (commit or stash with the user's OK), then run: npx create-specpilot@latest . --yes --extensions <all|none> (ask the user about the VS Code extensions).",
      "3. It adds the workflow files and the agent skills, keeps every existing file and commits nothing. Show the user `git status`, and commit with their OK.",
      "4. Then run /adopt-project in Claude Code (or tell the user to): it scans the code, writes the PRD, Tech and DB docs as the project is today, lists the gaps against the rules and lets the user choose how far to align. It never rewrites code by itself.",
    ],
  };
}
