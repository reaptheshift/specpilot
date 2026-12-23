// The CLI speaks the language the owner picks, at once: every text has both languages, and a Serbian run has no English left in it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough, Writable } from "node:stream";
import { afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { files, noun, setLanguage } from "../dist/i18n.js";
import { confirm, multiselect, select } from "../dist/prompts.js";
import { decideStack, mcpServers, scaffold } from "../dist/stacks/nextjs-supabase.js";
import { crewJobs } from "../dist/ui.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CLI = join(ROOT, "dist/index.js");
const ENV = {
  ...process.env,
  LOXPER_SKIP_UPDATE_CHECK: "1",
  LOXPER_VSCODE: "none",
  NO_COLOR: "1",
  GIT_AUTHOR_NAME: "Loxper test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Loxper test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};
const run = (cwd, ...args) => {
  const res = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env: ENV });
  return { status: res.status, text: res.stdout + res.stderr };
};
const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: ENV });
const scratch = () => mkdtempSync(join(tmpdir(), "loxper-lang-"));
afterEach(() => setLanguage("en"));

// ---- The source: every text goes through t(), with a Serbian side that says the same thing. ----

/** Splits TypeScript into its strings and templates, skipping comments: enough to check texts, without a parser. */
function literals(code) {
  const out = [];
  let i = 0;
  const string = (quote) => {
    const start = i++;
    const slots = [];
    while (code[i] !== quote) {
      if (i >= code.length) throw new Error(`Unclosed string: ${code.slice(start, start + 60)}`);
      if (code[i] === "\\") i += 2;
      else if (quote === "`" && code.startsWith("${", i)) {
        const from = i + 2;
        i = from;
        expression("}");
        slots.push(code.slice(from, i));
        i++;
      } else i++;
    }
    i++;
    out.push({ start, end: i, raw: code.slice(start, i), slots });
  };
  const expression = (until) => {
    let depth = 0;
    while (i < code.length) {
      const c = code[i];
      if (until && depth === 0 && c === until) return;
      if (code.startsWith("//", i)) i = code.indexOf("\n", i);
      else if (code.startsWith("/*", i)) i = code.indexOf("*/", i) + 2;
      else if (c === '"' || c === "'" || c === "`") string(c);
      else if (c === "/" && /(?:[(,=:!&|?\[]|\breturn)\s*$/.test(code.slice(Math.max(0, i - 10), i))) {
        // A regular expression.
        for (let set = false; ++i < code.length; ) {
          if (code[i] === "\\") i++;
          else if (code[i] === "[") set = true;
          else if (code[i] === "]") set = false;
          else if (code[i] === "/" && !set) break;
        }
        i++;
      } else {
        if ("({[".includes(c)) depth++;
        if (")}]".includes(c)) depth--;
        i++;
      }
    }
  };
  expression(null);
  return out;
}

/** The two arguments of every t(en, sr) call, as source text. */
function pairs(code) {
  const found = [];
  const strings = literals(code);
  for (const call of code.matchAll(/(?<![\w.])t\(/g)) {
    const from = call.index + call[0].length;
    if (strings.some((s) => s.start < call.index && call.index < s.end && !s.slots.some((x) => x.includes("t(")))) continue;
    if (/function t\($/.test(code.slice(0, from))) continue;
    let depth = 0;
    let at = from;
    const args = [];
    let begin = from;
    while (true) {
      const s = strings.find((x) => x.start === at);
      if (s) {
        at = s.end;
        continue;
      }
      const c = code[at];
      if ("({[".includes(c)) depth++;
      if (c === "," && depth === 0) {
        args.push(code.slice(begin, at));
        begin = at + 1;
      }
      if (")}]".includes(c) && depth-- === 0) break;
      at++;
    }
    if (code.slice(begin, at).trim()) args.push(code.slice(begin, at));
    found.push({ start: call.index, end: at + 1, en: args[0]?.trim() ?? "", sr: args[1]?.trim() ?? "", count: args.length });
  }
  return found;
}

const sources = ["src", "src/stacks"].flatMap((dir) =>
  readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(".ts")).map((f) => [`${dir}/${f}`, readFileSync(join(ROOT, dir, f), "utf8")]),
);

/** Texts that stay in English on purpose: help, what agents read, commit messages, and errors only a Loxper developer can cause. */
const ENGLISH = [
  /^Starter app from |^Initial commit from Loxper$/, // commit messages
  /^(git|cd|pnpm|next|prettier) /, // commands
  /^branch main$|^src\/lib, /, // names
  /^\$1 za kretanje$/, // the prompt library's hint, swapped
  /^Unknown language /, // no language to say it in
  /Na kom jeziku|^Set up a project · |^Loxper and the agents; code|^Loxper i agenti; kod/, // the language question, in both
  /^No installer for the stack |^No pinned version for /,
];

test("every text the CLI shows goes through t()", () => {
  const stray = [];
  for (const [file, code] of sources) {
    // What --questions prints is for agents, in English.
    const skipFrom = file === "src/questions.ts" ? code.indexOf("export function questionsForAgents") : code.length;
    // --help comes before anyone picked a language.
    const help = literals(code).find((s) => code.slice(0, s.start).endsWith("const HELP = ")) ?? { start: -1, end: -1 };
    const calls = pairs(code);
    for (const s of literals(code)) {
      if (s.start > skipFrom || (help.start <= s.start && s.end <= help.end) || calls.some((c) => c.start < s.start && s.end <= c.end)) continue;
      // The words of the literal itself: what's inside ${…} is checked on its own.
      let words = s.raw.slice(1, -1);
      for (const slot of s.slots) words = words.replace(`\${${slot}}`, "·");
      const shown = words.replace(/\\n/g, "\n");
      if (!/[A-Za-z]{2,}[,:]? [a-z]{2,}/.test(shown) || ENGLISH.some((re) => re.test(shown) || re.test(shown.trim()))) continue;
      stray.push(`${file}: ${shown.trim().slice(0, 100)}`);
    }
    for (const [, key, text] of code.slice(0, skipFrom).matchAll(/\b(message|hint|title|question|cancelled): "([^"]+)"/g)) {
      if (!ENGLISH.some((re) => re.test(text)) && !stray.some((x) => x.includes(text))) stray.push(`${file}: ${key}: ${text}`);
    }
  }
  assert.deepEqual(stray, []);
});

test("the two sides of every text differ, and hold the same values", () => {
  let count = 0;
  for (const [file, code] of sources) {
    for (const { en, sr, count: args } of pairs(code)) {
      count++;
      const where = `${file}: ${en.slice(0, 90)}`;
      assert.equal(args, 2, where);
      if (file === "src/i18n.ts" || en.startsWith("labelOf(")) continue;
      assert.notEqual(en, sr, where);
      // Paths, commands and flags the English side names are in the Serbian side too.
      for (const [name] of en.matchAll(/--[a-z][a-z-]+|\/[a-z]+-[a-z]+|`[a-z][^`$]+`|https?:\/\/[^\s"`]+/g)) {
        if (name.startsWith("`") && en.startsWith("`")) continue;
        assert.ok(sr.includes(name.replace(/[.,]$/, "")), `${where}\n  the Serbian side doesn't name ${name}`);
      }
      const names = (text) => [...new Set([...text.matchAll(/\b(shown|target|VERSION|INCOMING_DIR|MANIFEST_PATH|RUN|DEFAULT_DIR|MAX_AGENTS|folders|manifest\.loxper|machine\.agents)\b/g)].map((m) => m[1]))].sort();
      assert.deepEqual(names(sr), names(en), where);
    }
  }
  assert.ok(count > 150, `found ${count} texts`);
});

test("Serbian is ekavian, in Latin script, and never says whether the owner is a man or a woman", () => {
  for (const [file, code] of sources) {
    for (const { sr } of pairs(code)) {
      assert.doesNotMatch(sr, /[\u0400-\u04ff]/, `${file}: Cyrillic in ${sr}`);
      assert.doesNotMatch(sr, /\b(prije|poslije|uvijek|mijenja\w*|promijeni\w*|izmijen\w*|vrijem\w*|cijel\w*|uspjel\w*|datotek\w*|sučelj\w*|tisuć\w*|točk\w*|računal\w*)\b/i, `${file}: not ekavian Serbian: ${sr}`);
      // "nisi menjao", "kad si obrisala": a past tense with ti names a gender.
      assert.doesNotMatch(sr, /\b(si|nisi)\s+(?:\w+\s+)?\w+(ao|eo|io|uo|la)\b/i, `${file}: says the owner's gender: ${sr}`);
    }
  }
});

test("every pack label and hint a menu shows has its Serbian text", () => {
  for (const id of ["core", "web-app", "website", "mobile-app"]) {
    const pack = JSON.parse(readFileSync(join(ROOT, "packs", id, "pack.json"), "utf8"));
    if (id !== "core") assert.ok(pack.sr?.label && pack.sr?.hint, id);
    // An extension's label is its name in VS Code, so only the hint is translated.
    for (const e of pack.editorExtensions ?? []) assert.ok(!e.hint || e.sr?.hint, `${id}: ${e.id}`);
  }
});

test("Serbian numbers: 1 fajl, 2 fajla, 5 fajlova", () => {
  const say = (n) => noun(n, "fajl", "fajla", "fajlova");
  assert.deepEqual([0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111, 112].map(say), ["fajlova", "fajl", "fajla", "fajla", "fajlova", "fajlova", "fajlova", "fajlova", "fajl", "fajla", "fajlova", "fajl", "fajlova", "fajlova"]);
  assert.equal(files(1), "1 file");
  setLanguage("sr");
  assert.equal(files(3), "3 fajla");
});

test("the crew's jobs fit under the robots in both languages", () => {
  for (const lang of ["en", "sr"]) {
    setLanguage(lang);
    for (const [agent, job] of Object.entries(crewJobs())) assert.ok(job.length <= (agent === "orchestrator" ? 7 : 5), `${lang}: ${job}`);
  }
});

test("the starter app's steps are named when they run, not when the program loads", () => {
  const titles = () => [...scaffold, decideStack, mcpServers].map((step) => step.title);
  const english = titles();
  setLanguage("sr");
  titles().forEach((title, i) => assert.notEqual(title, english[i]));
});

// ---- The prompts: the library's own words too. ----

/** Runs a prompt on a fake terminal, presses Enter, and returns everything it drew. */
async function drawn(prompt) {
  const input = Object.assign(new PassThrough(), { isTTY: true, setRawMode() {} });
  let text = "";
  const output = Object.assign(new Writable({ write: (chunk, _, next) => ((text += chunk), next()) }), { columns: 100, rows: 40, isTTY: true });
  const answer = prompt({ input, output });
  setTimeout(() => input.write("\r"), 30);
  await answer;
  return text.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
}

test("the hints under a list, Yes and No follow the language", async () => {
  const options = [{ value: "a", label: "A" }];
  const all = async () => [
    await drawn((io) => select({ message: "?", options, ...io })),
    await drawn((io) => multiselect({ message: "?", options, required: false, ...io })),
    await drawn((io) => confirm({ message: "?", ...io })),
  ];
  const [one, many, yes] = await all();
  assert.match(one, /to navigate • Enter: confirm/);
  assert.match(many, /Space: select/);
  assert.match(yes, /Yes \/ .*No/);
  setLanguage("sr");
  const [jedan, vise, da] = await all();
  assert.match(jedan, /↑\/↓ za kretanje • Enter: potvrdi/);
  assert.match(vise, /Razmak: izaberi • Enter: potvrdi/);
  assert.match(vise, /ništa/);
  assert.match(da, /Da \/ .*Ne/);
  assert.doesNotMatch(jedan + vise + da, /navigate|confirm|select|Yes|none/);
});

// ---- Whole runs. ----

/** English words that never belong in a Serbian screen. Commands, paths, file names and commit messages may hold them. */
const LEFTOVER = /\b(the|your|you|is|are|and|with|what|which|this|that|files?|folder's|changed|nothing|done|next|failed|install(ed)?|create[ds]?|added?|keeps?|removes?|run|open|paste|none|recommended|cancelled|no template)\b/i;
function assertSerbian(text, where) {
  for (const line of text.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").split("\n")) {
    const said = line
      .replace(/Spec-driven agentic development|Next\.js/g, "")
      .replace(/git (add|commit|-C|status|diff|stash|clean|checkout)\b.*?(?=  |$)/g, "")
      .replace(/`[^`]*`/g, "")
      .replace(/"[^"]*"/g, "")
      .replace(/(?:~|\.{0,2})?\/[\w.@/<>-]+|[\w.-]+\/[\w./-]*|--[\w-]+|npx(\.cmd)? .*?(?=  |$)|\b[\w-]+\.(md|json|ts|mjs)\b/g, "");
    assert.doesNotMatch(said, LEFTOVER, `${where}: ${line.trim()}`);
  }
}

test("a Serbian project: every command answers in Serbian, from its first line", () => {
  const home = scratch();
  const made = run(home, "Moj sajt", "--language", "sr", "--yes", "--extensions", "none", "--idea", "sajt za pekaru");
  assert.equal(made.status, 0, made.text);
  assert.match(made.text, /Dodavanje Loxper workflow-a/);
  assert.match(made.text, /Gotovo\. Moj sajt je spreman\./);
  assert.match(made.text, /Srećna gradnja!/);
  assert.match(made.text, /\/plan-project sajt za pekaru/, "what's copied stays exactly as it is");
  assertSerbian(made.text, "create");
  const dir = join(home, "Moj sajt");
  assert.equal(git(dir, "log", "-1", "--format=%s").stdout.trim(), "Initial commit from Loxper", "commit messages stay in English");

  // No flag from here on: the project remembers its language.
  const texts = { "up to date": run(dir, "update", "--yes"), agents: run(dir, "update", "--agents", "4"), "no starter": run(dir, "setup", "--yes") };
  assert.match(texts["up to date"].text, /Sve je već aktuelno/);
  assert.match(texts.agents.text, /najviše 4 agenta odjednom/);
  assert.equal(texts["no starter"].status, 1);
  git(dir, "commit", "-qam", "agents");
  // An edited file and an older copy of another one, so the update has something to say.
  const manifest = join(dir, ".loxper/manifest.json");
  const saved = JSON.parse(readFileSync(manifest, "utf8"));
  appendFileSync(join(dir, "AGENTS.md"), "\nMoje pravilo.\n");
  saved.files["AGENTS.md"] = "0".repeat(64);
  delete saved.files[".claude/rules/language.md"];
  writeFileSync(manifest, JSON.stringify(saved, null, 2));
  texts["dry update"] = run(dir, "update", "--dry-run");
  assert.match(texts["dry update"].text, /Šta bi ažuriranje uradilo/);
  assert.match(texts["dry update"].text, /Za spajanje +1 fajl sa tvojim izmenama/);
  texts.uncommitted = run(dir, "update", "--yes");
  assert.match(texts.uncommitted.text, /Ima izmena koje nisu u commit-u/);
  git(dir, "commit", "-qam", "edit");
  texts.update = run(dir, "update", "--yes");
  assert.match(texts.update.text, /Sledeći koraci/);
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "updated");
  texts["change template"] = run(dir, "update", "--type", "website", "--dry-run");
  assert.match(texts["change template"].text, /Šta bi uradio prelazak na šablon „Veb sajt”/);
  texts["coming soon"] = run(dir, "update", "--type", "mobile-app", "--yes");
  assert.match(texts["coming soon"].text, /Mobilna aplikacija: stiže uskoro/);
  texts["dry remove"] = run(dir, "remove", "--dry-run");
  texts.remove = run(dir, "remove", "--yes");
  assert.match(texts.remove.text, /Loxper je uklonjen; tvoj kod nije diran/);
  for (const [name, res] of Object.entries(texts)) assertSerbian(res.text, name);
});

test("an existing project in Serbian, and what it refuses", () => {
  const dir = join(scratch(), "stari");
  mkdirSync(dir);
  writeFileSync(join(dir, "main.py"), "print(1)\n");
  const noGit = run(dir, ".", "--language", "sr", "--yes", "--extensions", "none");
  assert.equal(noGit.status, 1);
  git(dir, "init", "-q");
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "start");
  const misfit = run(dir, ".", "--language", "sr", "--yes", "--type", "website", "--extensions", "none");
  const added = run(dir, ".", "--language", "sr", "--yes", "--extensions", "none");
  assert.equal(added.status, 0, added.text);
  assert.match(added.text, /Loxper je dodat u ovaj projekat/);
  const again = run(dir, ".", "--language", "sr", "--yes");
  assert.match(again.text, /To je već Loxper projekat/);
  for (const [name, res] of Object.entries({ noGit, misfit, added, again })) assertSerbian(res.text, name);
});

test("English stays the default, and an unknown language is refused before anything happens", () => {
  const home = scratch();
  const res = run(home, "app", "--yes", "--extensions", "none");
  assert.match(res.text, /Done\. app is ready\./);
  assert.doesNotMatch(res.text, /[čćšžđ]/i);
  const wrong = run(home, "drugi", "--language", "hr", "--yes");
  assert.equal(wrong.status, 1);
  assert.match(wrong.text, /Unknown language "hr"\. Available: en, sr\./);
  assert.deepEqual(readdirSync(home), ["app"]);
  // For agents, always English, whatever the flag says.
  assert.doesNotMatch(run(home, "--questions", "--language", "sr").text.replace(/Srpski/g, ""), /[čćšžđ]/i);
});
