import { AGENT_PROFILES, machineEstimate } from "./agents.js";
import { loadPack, recommendedExtensions, type Pack } from "./packs.js";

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

/** Start from a template, or with the workflow on its own. */
export function templateOptions(mode: "new" | "existing"): QuestionOption[] {
  return mode === "new"
    ? [
        { value: "template", label: "From a template", hint: "its stack decided: Next.js + Supabase today; the starter app is built once you approve the plan", recommended: true },
        { value: "none", label: "Without a template", hint: "any language or framework: you choose the technology while planning" },
      ]
    : [
        { value: "none", label: "No template", hint: "recommended: /adopt-project learns your code and sets up rules and checks that fit it", recommended: true },
        { value: "template", label: "A template's rules and skills", hint: "only if the project uses its stack (Next.js + Supabase today); never its starter app" },
      ];
}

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
  const core = loadPack("core");
  const extensions = recommendedExtensions(core, available[0] ?? null);
  const questions: Question[] = [
    {
      id: "language",
      flag: "--language",
      message: "Which language should the agents talk to you in?",
      kind: "select",
      options: [
        { value: "en", label: "English", recommended: true },
        { value: "sr", label: "Srpski", hint: "Serbian: Latin script, ekavian, plain language; code and docs stay in English" },
      ],
      default: "en",
      note: "Ask it in English and in Serbian. Serbian adds a rule that makes every agent talk to the user in Serbian. Specpilot's own messages stay in English.",
    },
    {
      id: "directory",
      flag: "<directory> (first argument)",
      message: "Where should the project go? (a new folder's name, or empty for this folder)",
      kind: "text",
      default: ".",
      note: "A new folder's name (created next to where the command runs), or '.' for the current folder. An empty folder becomes a new project. A folder that already has files is an existing project: follow the existingProject steps instead of the rest of these questions. With a template, the folder name becomes the package name: lowercase letters, digits, '-', '_' or '.'. The folder is the user's own git repository.",
    },
    {
      id: "template",
      flag: "--no-template for none; --type and --stack for a template",
      message: "Start from a template?",
      kind: "select",
      options: templateOptions("new"),
      default: "template",
      note: "A template decides the stack and brings its rules and skills; its starter app is built once the plan is approved. Without one, the project can use any language or framework: /plan-project chooses the technology with the user and sets up its rules and checks. If the user's idea doesn't fit a template (a CLI, a Python script, a mobile app today…), recommend no template.",
    },
    {
      id: "type",
      flag: "--type",
      message: "What are we building today?",
      kind: "select",
      options: typeOptions(types),
      default: available[0]?.id ?? "",
      note: "Only with a template. Options with disabled: true are coming soon: show them to the user, but they can't be picked.",
    },
    {
      id: "stack",
      flag: "--stack",
      message: "Which stack?",
      kind: "select",
      options: available.flatMap(stackOptions),
      default: available[0] ? (defaultStack(available[0]) ?? "") : "",
      note: "Only with a template. One stack exists today; tell the user it's the recommended and only option rather than asking.",
    },
    {
      id: "extensions",
      flag: "--extensions",
      message: "Install the recommended VS Code extensions?",
      kind: "multiselect",
      options: extensions.map((e) => ({ value: e.id, label: e.label, hint: e.hint })),
      default: "all",
      note: "Recommend all of them. Answer 'all', 'none', or a comma-separated list of ids. Without a template only the general ones apply (" +
        (core.editorExtensions ?? []).map((e) => e.label).join(", ") +
        "). They install into VS Code when it's found; the project always gets .vscode/extensions.json, so VS Code suggests them anyway.",
    },
    {
      id: "agents",
      flag: "--agents",
      message: "How many agents may build at the same time?",
      kind: "select",
      options: AGENT_PROFILES.map((p) => ({ value: p.value, label: `${p.label}: ${p.agents}`, recommended: p.value === "normal" })),
      default: "normal",
      note: `Recommend normal (10). This computer runs about ${machineEstimate().agents} comfortably; more still works, builds just wait for each other, and more agents use the user's Claude usage faster. A number up to 50 also works. It can be changed later with update --agents <n>.`,
    },
  ];
  return {
    tool: "create-specpilot",
    version,
    instructions: [
      "Ask the user each question below in order, one at a time, showing the options with their hints. Skip type and stack when the user chose no template.",
      "Then run, from the folder where the project should be created:",
      "  with a template:    npx create-specpilot@latest <directory> --language <en|sr> --type <type> --stack <stack> --extensions <all|none|ids> --agents <light|normal|high|max> --yes",
      "  without a template: npx create-specpilot@latest <directory> --language <en|sr> --no-template --extensions <all|none|ids> --agents <light|normal|high|max> --yes",
      "With a template it takes about a minute and needs Node 20.12+, pnpm and git; without one it takes seconds and needs Node and git.",
      "With a template, the stack is recorded as decided (Next.js, Supabase, shadcn/ui, Tailwind, Zod, pnpm) and its rules, skills and the Next.js MCP are installed, but the starter app isn't built yet: /plan-project builds it (create-specpilot setup) once the user approves the plan, in the layout the plan chose. So don't ask the user about technologies here: /plan-project covers the product, the surfaces, the data and any outside services. Without a template, /plan-project also chooses the technology with the user.",
      "It only sets the project up; it never starts Claude Code. When it finishes, relay its warnings and its Next steps: open the project folder in VS Code with Claude Code and run /plan-project (optionally followed by a description of the project).",
    ],
    questions,
    existingProject: [
      "To add Specpilot to a project that already exists, in any language (when the user says adopt, add Specpilot to this project, or similar), don't ask the questions above. Instead:",
      "1. Work in the project's root folder. Make sure it's a git repository with a clean working tree: commit or stash with the user's OK.",
      "2. Ask the user which language the agents should talk to them in (English or Serbian). Then: no template (recommended: /adopt-project learns the code and sets up rules that fit it) or the Next.js + Supabase template's rules and skills (only for a Next.js app; its starter app is never added). Ask about the VS Code extensions.",
      "3. Run: npx create-specpilot@latest . --yes --language <en|sr> --extensions <all|none> and --no-template, or --type web-app --stack nextjs-supabase for the template. It adds the workflow files, keeps every existing file, never changes code and commits nothing.",
      "4. Show the user `git status`, and commit with their OK.",
      "5. Then run /adopt-project in Claude Code (or tell the user to): it reads the code, writes the PRD, Tech and DB docs as the project is today, lists the gaps and lets the user choose how far to align. It never rewrites code by itself.",
    ],
  };
}
