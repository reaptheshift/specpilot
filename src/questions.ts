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
        { value: "template", label: "From a template", hint: "a web app (Next.js + Supabase) or a website (Astro or Next.js), with rules and skills made for it", recommended: true },
        { value: "none", label: "Without a template", hint: "any language or framework: you choose the technology while planning" },
      ]
    : [
        { value: "none", label: "No template", hint: "recommended: /adopt-project learns your code and sets up rules and checks that fit it", recommended: true },
        { value: "template", label: "A template's rules and skills", hint: "only if the project fits it: a Next.js + Supabase app, or an Astro or Next.js website" },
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
 * (`create-loxper --questions`). The interactive prompts ask the same things in the same order.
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
      note: "Ask it in English and in Serbian. Serbian adds a rule that makes every agent talk to the user in Serbian. Loxper's own messages stay in English.",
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
      note: "A template brings the rules and skills made for one kind of project. Without one, the project can use any language or framework: /plan-project chooses the technology with the user and sets up its rules and checks. If the user's idea doesn't fit a template (a CLI, a Python script, a mobile app today…), recommend no template.",
    },
    {
      id: "type",
      flag: "--type",
      message: "What are we building today?",
      kind: "select",
      options: typeOptions(types),
      default: available[0]?.id ?? "",
      note: "Only with a template. Recommend by the idea: website when people mostly read it and get in touch, book or buy one simple thing (a company site, a portfolio, a landing page, a blog); web-app when people sign in and work in it. Options with disabled: true are coming soon: show them to the user, but they can't be picked.",
    },
    {
      id: "stack",
      flag: "--stack",
      message: "Which stack?",
      kind: "select",
      options: available.flatMap(stackOptions),
      default: available[0] ? (defaultStack(available[0]) ?? "") : "",
      note: "Only with a template, and each has one stack: nextjs-supabase for web-app, astro-or-nextjs for website (/plan-project recommends Astro or Next.js from the conversation). Tell the user rather than asking, and leave --stack out.",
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
    tool: "create-loxper",
    version,
    instructions: [
      "Ask the user each question below in order, one at a time, showing the options with their hints. Skip type and stack when the user chose no template.",
      "Then run, from the folder where the project should be created:",
      "  with a template:    npx create-loxper@latest <directory> --language <en|sr> --type <type> --extensions <all|none|ids> --agents <light|normal|high|max> --yes",
      "  without a template: npx create-loxper@latest <directory> --language <en|sr> --no-template --extensions <all|none|ids> --agents <light|normal|high|max> --yes",
      "With a template it takes about a minute and needs Node 20.12+, pnpm and git; without one it takes seconds and needs Node and git.",
      "Don't ask the user about technologies here: /plan-project covers that. With web-app the stack is recorded as decided (Next.js, Supabase, shadcn/ui, Tailwind, Zod, pnpm) and the starter app is built once the user approves the plan, in the layout the plan chose. With website there is no starter app: /plan-project recommends Astro or Next.js and the hosting, and the agents build the whole site from the approved plan and design. Without a template, /plan-project chooses the technology with the user.",
      "It only sets the project up; it never starts Claude Code. When it finishes, relay its warnings and its Next steps: open the project folder in VS Code with Claude Code and run /plan-project (optionally followed by a description of the project).",
    ],
    questions,
    existingProject: [
      "To add Loxper to a project that already exists, in any language (when the user says adopt, add Loxper to this project, or similar), don't ask the questions above. Instead:",
      "1. Work in the project's root folder. Make sure it's a git repository with a clean working tree: commit or stash with the user's OK.",
      "2. Ask the user which language the agents should talk to them in (English or Serbian). Then: no template (recommended: /adopt-project learns the code and sets up rules that fit it) or a template's rules and skills: web-app (only for a Next.js + Supabase app; its starter app is never added) or website (only for an Astro or Next.js website). Ask about the VS Code extensions.",
      "3. Run: npx create-loxper@latest . --yes --language <en|sr> --extensions <all|none> and --no-template, or --type web-app or --type website for a template. It adds the workflow files, keeps every existing file, never changes code and commits nothing.",
      "4. Show the user `git status`, and commit with their OK.",
      "5. Then run /adopt-project in Claude Code (or tell the user to): it reads the code, writes the PRD, Tech and DB docs as the project is today, lists the gaps and lets the user choose how far to align. It never rewrites code by itself.",
    ],
  };
}
