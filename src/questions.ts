import { AGENT_PROFILES, machineEstimate } from "./agents.js";
import { RUN } from "./brand.js";
import { hintOf, labelOf, t } from "./i18n.js";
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

export function typeOptions(types: Pack[]): QuestionOption[] {
  return types.map((type) => ({
    value: type.id,
    label: labelOf(type),
    hint: type.status === "available" ? hintOf(type) : t("coming soon", "stiže uskoro"),
    disabled: type.status !== "available",
  }));
}

/**
 * The CLI's advanced choice: a template picked by hand. Everyone else starts without one, and /plan-project
 * recommends a template once it knows what the project is.
 */
export function templateMenu(types: Pack[], mode: "new" | "existing"): QuestionOption[] {
  const none =
    mode === "new"
      ? t("the default: /plan-project recommends one once it knows your project", "podrazumevano: /plan-project preporuči neki kad upozna tvoj projekat")
      : t("the default: /adopt-project learns your code and sets up rules that fit it", "podrazumevano: /adopt-project upozna tvoj kod i postavi pravila po njegovoj meri");
  return [...typeOptions(types), { value: "none", label: t("No template", "Bez šablona"), hint: none }];
}

export function stackOptions(type: Pack): QuestionOption[] {
  return (type.stacks ?? []).map((s) => ({
    value: s.id,
    label: labelOf(s),
    hint: [s.recommended ? t("recommended", "preporučeno") : "", s.status === "available" ? hintOf(s) : t("coming soon", "stiže uskoro")]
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
 * (`create-loxper --questions`). The interactive prompts ask the same things in the same order. Always in English:
 * an agent reads it, and asks in the user's language.
 */
export function questionsForAgents(types: Pack[], version: string) {
    const core = loadPack("core");
  const extensions = recommendedExtensions(core, null);
  const questions: Question[] = [
    {
      id: "language",
      flag: "--language",
      message: "Which language should Loxper and its agents talk to you in?",
      kind: "select",
      options: [
        { value: "en", label: "English", recommended: true },
        { value: "sr", label: "Srpski", hint: "Serbian: Latin script, ekavian, plain language; code and docs stay in English" },
      ],
      default: "en",
      note: "Ask it in English and in Serbian. Serbian adds a rule that makes every agent talk to the user in Serbian, and Loxper's own messages are in Serbian from then on (this command, update, remove): relay them as they are.",
    },
    {
      id: "directory",
      flag: "<directory> (first argument)",
      message: "Where should the project go? (a new folder's name, or empty for this folder)",
      kind: "text",
      default: ".",
      note: "A new folder's name (created next to where the command runs), or '.' for the current folder. An empty folder becomes a new project. A folder that already has files is an existing project: follow the existingProject steps instead of the rest of these questions. Recommend a short name in lowercase with '-' for spaces (my-app); any name works. The folder is the user's own git repository.",
    },
    {
      id: "extensions",
      flag: "--extensions",
      message: "Install the recommended VS Code extensions?",
      kind: "multiselect",
      options: extensions.map((e) => ({ value: e.id, label: e.label, hint: e.hint })),
      default: "all",
      note: "Recommend all of them. Answer 'all', 'none', or a comma-separated list of ids. They install into VS Code when it's found; the project always gets .vscode/extensions.json, so VS Code suggests them anyway. A template chosen later adds its own (Prettier, Tailwind CSS IntelliSense…), unless the answer here is none.",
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
      "Ask the user each question below in order, one at a time, showing the options with their hints.",
      "Don't ask about a template or a technology: /plan-project talks the project through with the user first, then recommends a template (or none) with the reasons, and the user decides. Only when the user already said they want to start from a template, use `advanced` below.",
      "Then run, from the folder where the project should be created:",
      `  ${RUN} <directory> --language <en|sr> --extensions <all|none|ids> --agents <light|normal|high|max> --yes`,
      "It takes seconds, plus the VS Code extensions, and needs Node 20.12+ and git.",
      "It only sets the project up; it never starts Claude Code. When it finishes, relay its warnings and its Next steps: open the project folder in VS Code with Claude Code and run /plan-project (optionally followed by a description of the project).",
    ],
    advanced: {
      when: "The user already knows what they're building and asks to start from a template. Add the flag to the command above; it then also needs pnpm and takes about a minute. The template can still be changed while planning.",
      flag: "--type",
      options: typeOptions(types),
      notes: [
        "website: people mostly read it and get in touch, book or buy one simple thing. web-app: people sign in and work in it. Options with disabled: true are coming soon and can't be picked.",
        "Each template has one stack, so leave --stack out: nextjs-supabase for web-app (Next.js, Supabase, shadcn/ui, Tailwind, Zod, pnpm; its starter app is built once the user approves the plan), astro-or-nextjs for website (/plan-project recommends Astro or Next.js; no starter app).",
      ],
    },
    questions,
    existingProject: [
      "To add Loxper to a project that already exists, in any language (when the user says adopt, add Loxper to this project, or similar), don't ask the questions above. Instead:",
      "1. Work in the project's root folder. Make sure it's a git repository with a clean working tree: commit or stash with the user's OK.",
      "2. Ask the user which language the agents should talk to them in (English or Serbian). Ask about the VS Code extensions. Don't ask about a template: /adopt-project learns the code and sets up rules that fit it. Only when the user asks for one: web-app (only for a Next.js + Supabase app; its starter app is never added) or website (only for an Astro or Next.js website).",
      `3. Run: ${RUN} . --yes --language <en|sr> --extensions <all|none> (and --type web-app or --type website when they asked for a template). It adds the workflow files, keeps every existing file, never changes code and commits nothing.`,
      "4. Show the user `git status`, and commit with their OK.",
      "5. Then run /adopt-project in Claude Code (or tell the user to): it reads the code, writes the PRD, Tech and DB docs as the project is today, lists the gaps and lets the user choose how far to align. It never rewrites code by itself.",
    ],
  };
}
