// The plan overview page: reads /docs.json (the plan's Markdown), builds the model and draws every section.
// Polls every 4 seconds and redraws when a file changed, so it follows the planner's edits.

import { buildOverviewModel } from "./overview-model.js";
import { drawDiagram, themeDiagrams } from "./overview-diagrams.js";
import { el, useMarkdownLibraries } from "./overview-dom.js";
import { codeLayout, database, environments, surfacesAndWhere, technology, whatWeBuild } from "./overview-product.js";
import { hero, howTheWorkRuns, milestones, openQuestions, prerequisites } from "./overview-plan.js";

const MARKED_URL = "https://cdn.jsdelivr.net/npm/marked@18.4.1/lib/marked.esm.js";
const PURIFY_URL = "https://cdn.jsdelivr.net/npm/dompurify@3.5.1/dist/purify.es.mjs";
const POLL_MS = 4000;

const content = document.getElementById("content");
const sectionNav = document.getElementById("section-nav");
let lastSignature = null;
let drawing = false;

async function loadMarkdownLibraries() {
  try {
    const [{ marked }, purifyModule] = await Promise.all([import(MARKED_URL), import(PURIFY_URL)]);
    useMarkdownLibraries(marked, purifyModule.default);
  } catch (error) {
    console.warn("plan-view overview: Markdown libraries could not be loaded; text is shown plain", error);
  }
}

function sections(model) {
  return [
    whatWeBuild(model.prd),
    surfacesAndWhere(model.foundation),
    technology(model.foundation, model.tech),
    codeLayout(model.foundation),
    environments(model.foundation),
    database(model.db),
    milestones(model.plan),
    howTheWorkRuns(model.foundation),
    prerequisites(model.prerequisites, model.foundation),
    openQuestions(model.openQuestions),
  ].filter(Boolean);
}

async function render(files) {
  drawing = true;
  const scrollY = window.scrollY;
  const model = buildOverviewModel(files);
  document.title = `${model.project} · Plan overview`;
  document.getElementById("project-name").textContent = model.project;

  const blocks = sections(model);
  content.replaceChildren(hero(model), ...blocks);
  sectionNav.replaceChildren(
    ...blocks.map((section) => el("a", { href: `#${section.id}` }, section.querySelector("h2")?.dataset.title ?? section.id)),
  );

  await themeDiagrams();
  for (const slot of content.querySelectorAll("[data-diagram]")) await drawDiagram(slot, slot.diagramCode);
  window.scrollTo({ top: scrollY });
  drawing = false;
}

async function poll() {
  try {
    const response = await fetch("/docs.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const docs = await response.json();
    const signature = JSON.stringify(docs.files);
    document.getElementById("updated").textContent = `Checked ${new Date().toLocaleTimeString()}${docs.warnings?.length ? ` · ${docs.warnings.join("; ")}` : ""}`;
    if (signature !== lastSignature && !drawing) {
      lastSignature = signature;
      await render(docs.files);
    }
  } catch (error) {
    document.getElementById("updated").textContent = `Can't reach the plan-view server (${error.message}). Is it still running?`;
  }
}

matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  lastSignature = null;
  poll();
});

await loadMarkdownLibraries();
await poll();
setInterval(poll, POLL_MS);
