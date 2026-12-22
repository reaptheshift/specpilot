// The website template ships tested code inside its skills. This takes that code out of the Markdown exactly as an
// agent would, builds a real site from it with today's versions of every tool, and runs the site's own checks.
// Slow (about a minute) and needs the network, so it runs only with LOXPER_E2E=1: pnpm test:e2e
// The browser part also needs Playwright's Chromium: it runs on GitHub, or with LOXPER_E2E_BROWSER=1.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const skip = !process.env.LOXPER_E2E && "set LOXPER_E2E=1 to run (pnpm test:e2e)";
const skipBrowser = !process.env.CI && !process.env.LOXPER_E2E_BROWSER && "set LOXPER_E2E_BROWSER=1 to run in Chromium";
const SKILLS = fileURLToPath(new URL("../packs/website/files/.claude/skills", import.meta.url));
const FIXTURES = fileURLToPath(new URL("./fixtures/website", import.meta.url));
const recipe = (rel) => readFileSync(join(SKILLS, rel), "utf8");

/** Runs a shell command in the project. Rejects with its output when it fails. */
function sh(cwd, command, env = {}) {
  return new Promise((done) => {
    const child = spawn(command, { cwd, shell: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, FORCE_COLOR: "0", CF_SEND_TELEMETRY: "false", ...env } });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("close", (status) => done({ status, output }));
  });
}
async function ok(cwd, command, env) {
  const res = await sh(cwd, command, env);
  assert.equal(res.status, 0, `${command}\n${res.output.slice(-4000)}`);
  return res.output;
}

/** The commands of the first `sh` block under a heading, with continued lines joined. */
const commands = (text, heading) =>
  /```sh\n([\s\S]*?)```/.exec(text.slice(text.indexOf(heading)))[1].replace(/\\\n\s*/g, "").trim().split("\n");
const jsonBlock = (text, heading) => JSON.parse(/```json\n([\s\S]*?)```/.exec(text.slice(text.indexOf(heading)))[1]);

/** Every version is exact, so the build that was tested is the build that ships. */
function checkPinned(app) {
  const { dependencies, devDependencies } = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
  const ranges = Object.entries({ ...dependencies, ...devDependencies }).filter(([, version]) => !/^\d+\.\d+\.\d+/.test(version));
  assert.deepEqual(ranges, []);
}

/** Writes every ```lang file=<path> block of the skills into the project, then the append= blocks. */
function extract(app, only = () => true) {
  const appended = [];
  for (const rel of readdirSync(SKILLS, { recursive: true }).map(String)) {
    if (!rel.endsWith(".md")) continue;
    for (const [, kind, path, code] of recipe(rel).matchAll(/```\w+ (file|append)=(\S+)\n([\s\S]*?)```/g)) {
      if (!only(path)) continue;
      if (kind === "append") appended.push([path, code]);
      else {
        mkdirSync(dirname(join(app, path)), { recursive: true });
        writeFileSync(join(app, path), code);
      }
    }
  }
  for (const [path, code] of appended) appendFileSync(join(app, path), `\n${code}`);
}
function addScripts(app, scripts) {
  const file = join(app, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, `${JSON.stringify({ ...pkg, scripts: { ...pkg.scripts, ...scripts } }, null, 2)}\n`);
}
/** Every :hover rule of the built CSS sits behind a mouse or trackpad, and there are some. */
function checkHover(css) {
  const open = [];
  let start = 0;
  let behind = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === "{") {
      const head = css.slice(start, i).trim();
      if (head.includes(":hover")) {
        assert.ok([...open, head].some((h) => /hover: ?hover/.test(h) && /pointer: ?fine/.test(h)), `a hover rule for every device: ${head}`);
        behind++;
      }
      open.push(head);
    } else if (css[i] === "}") open.pop();
    if ("{};".includes(css[i])) start = i + 1;
  }
  assert.ok(behind > 0, "the hover styles are in the CSS");
}
const cssOf = (dir) => readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith(".css")).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");

const BAD_CLASSES = ["bg-blue-500", "text-[17px]", "nonsense"];

describe("the Astro recipes build a real site", { skip, concurrency: true }, () => {
  let root, app;
  before(async () => {
    root = mkdtempSync(join(tmpdir(), "loxper-astro-"));
    app = join(root, "site");
    const setup = recipe("project-setup/references/astro.md");
    const e2e = recipe("site-testing/references/e2e.md");
    await ok(root, commands(setup, "## 1. Create it")[0].replace("create-astro@<version>", "create-astro@latest").replace(".loxper/setup/<name>", "site"));
    extract(app, (path) => path === "pnpm-workspace.yaml");
    for (const command of commands(setup, "## 2. Packages")) await ok(app, command);
    await ok(app, "pnpm add -D @playwright/test vitest @types/node");
    rmSync(join(app, "src"), { recursive: true });
    extract(app);
    cpSync(join(SKILLS, "project-setup/references/eslint.astro.mjs"), join(app, "eslint.config.mjs"));
    cpSync(join(FIXTURES, "astro"), app, { recursive: true });
    writeFileSync(join(app, ".prettierignore"), "dist\n.astro\n.cloudflare\npnpm-lock.yaml\npublic\nREADME.md\n.vscode\n");
    const databaseId = /staging: \{[\s\S]*?databaseId: '([^']+)'/.exec(setup)[1];
    const scripts = { ...jsonBlock(setup, "## 5. Scripts"), ...jsonBlock(e2e, "## Scripts"), test: "vitest run" };
    scripts["db:local"] = scripts["db:local"].replace("<staging database id>", databaseId);
    addScripts(app, scripts);
    // Only the shipped code's format is under test: the fixtures and the files other tools wrote are formatted here.
    const fixtures = readdirSync(join(FIXTURES, "astro"), { recursive: true }).map(String).filter((f) => /\.\w+$/.test(f));
    await ok(app, `pnpm prettier --write package.json tsconfig.json ${fixtures.join(" ")}`);
    await ok(app, "pnpm build --mode staging");
  });
  after(() => rmSync(root, { recursive: true, force: true }));

  test("type check, lint, format and unit tests pass", async () => {
    await Promise.all(["pnpm typecheck", "pnpm lint", "pnpm format:check", "pnpm test"].map((command) => ok(app, command)));
  });
  test("versions are pinned exactly", () => checkPinned(app));
  test("hover styles exist, and only for a mouse", () => checkHover(cssOf(join(app, ".cloudflare/output"))));
  test("lint refuses what isn't in the design system or is in the wrong folder", async () => {
    const lint = async (path, code) => (await sh(app, `pnpm exec eslint --stdin --stdin-filename ${path} <<'CODE'\n${code}\nCODE`)).output;
    const bad = await lint("src/components/sections/Hero.astro", `---\nimport Faq from '@/components/sections/Faq.astro';\n---\n<div style="color: red" class="${BAD_CLASSES.join(" ")}"><Faq /></div>`);
    for (const message of [...BAD_CLASSES.filter((c) => !c.includes("[")), "No arbitrary values", "No inline styles", "A section never imports a section"]) assert.ok(bad.includes(message), `${message}\n${bad}`);
    assert.match(await lint("src/helpers/x.ts", "export const x = 1;"), /no-unknown-files/);
  });
  test("the shipped end-to-end tests pass on the build, with a real form and database", { skip: skipBrowser }, async () => {
    if (process.env.CI) await ok(app, "pnpm exec playwright install --with-deps chromium");
    await ok(app, "pnpm db:local");
    await ok(app, "pnpm test:e2e");
  });
  test("tests that write are never offered for production", async () => {
    const list = (address, more = "") => sh(app, `pnpm exec playwright test --list ${more}`, { E2E_BASE_URL: address });
    assert.doesNotMatch((await list("https://www.example.com")).output, /@form/);
    assert.match((await list("https://www.example.com", "--grep @form")).output, /No tests found/);
    assert.match((await list("https://staging.example.com")).output, /@form/);
  });
});

describe("the Next.js recipe builds a real site", { skip, concurrency: true }, () => {
  let root, app;
  before(async () => {
    root = mkdtempSync(join(tmpdir(), "loxper-next-"));
    app = join(root, "site");
    const setup = recipe("project-setup/references/nextjs.md");
    await ok(root, commands(setup, "## 1. Create it")[0].replace("create-next-app@<version>", "create-next-app@latest").replace(".loxper/setup/<name>", "site"));
    for (const command of commands(setup, "## 2. Packages")) await ok(app, command);
    rmSync(join(app, "src/app/globals.css"));
    extract(app, (path) => ["src/styles/global.css", "src/lib/variants.ts"].includes(path));
    writeFileSync(join(app, "src/lib/site.ts"), /```ts\n(\/\/ src\/lib\/site\.ts[\s\S]*?)```/.exec(setup)[1]);
    cpSync(join(SKILLS, "project-setup/references/eslint.next.mjs"), join(app, "eslint.config.mjs"));
    cpSync(join(FIXTURES, "next"), app, { recursive: true });
    addScripts(app, jsonBlock(setup, "## 4. Scripts"));
    const built = await ok(app, "pnpm build");
    assert.doesNotMatch(built, /Issue #|Invalid empty selector/, built);
  });
  after(() => rmSync(root, { recursive: true, force: true }));

  test("type check and lint pass", async () => {
    await ok(app, "pnpm typecheck");
    await ok(app, "pnpm lint");
  });
  test("versions are pinned exactly", () => checkPinned(app));
  test("hover styles exist, and only for a mouse", () => checkHover(cssOf(join(app, ".next/static"))));
  test("lint refuses what isn't in the design system", async () => {
    const code = `import { Hero } from '@/components/sections/hero';\nexport const Bad = () => <div style={{ color: 'red' }} className="${BAD_CLASSES.join(" ")}"><Hero title="a" cta="b" /></div>;`;
    const bad = (await sh(app, `pnpm exec eslint --stdin --stdin-filename src/components/sections/bad.tsx <<'CODE'\n${code}\nCODE`)).output;
    for (const message of ["bg-blue-500", "nonsense", "No arbitrary values", "No inline styles", "A section never imports a section"]) assert.ok(bad.includes(message), `${message}\n${bad}`);
  });
});
