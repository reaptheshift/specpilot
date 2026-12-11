// Overview sections about the plan: the header, milestones, how the work runs, prerequisites, open questions.

import { milestoneGraph, statusClass } from "./overview-diagrams.js";
import { block, chip, diagramSlot, el, inline, notWritten, prose, table } from "./overview-dom.js";

const APPROVE_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16.5 9"/></svg>';

export function hero(model) {
  const plan = model.plan;
  const approved = /approved|verified|done|🔵|🟣|🟢/i.test(plan?.status ?? "");
  return el(
    "section",
    { class: "hero", "aria-label": "The plan" },
    el("h1", {}, model.project),
    el("div", { class: "hero-meta" }, plan ? chip(`Plan: ${plan.status || "🟡 Draft"}`) : chip("No plan yet", "draft"), plan?.defaultMode ? chip(`Default mode: ${plan.defaultMode}`, "plain") : null),
    plan?.intro ? prose(plan.intro, "prose hero-intro") : null,
    approved
      ? el("div", { class: "approve" }, el("span", { class: "approve-icon", html: APPROVE_ICON }), el("div", {}, el("strong", {}, "This plan is approved."), el("p", { class: "muted" }, "To change it, ask for the change in Claude Code: /plan-project handles it as a change request.")))
      : el(
          "div",
          { class: "approve" },
          el("span", { class: "approve-icon", html: APPROVE_ICON }),
          el(
            "div",
            {},
            el("strong", {}, "How to approve this plan"),
            el(
              "ol",
              {},
              el("li", {}, "Read this page, and the files in docs/ if you want the details."),
              el("li", {}, "Ask for any change in Claude Code, in your own words. This page updates on its own."),
              el("li", {}, "When it's right, type ", el("code", {}, "approved"), " in Claude Code."),
            ),
          ),
        ),
  );
}

export function milestones(plan) {
  if (!plan?.milestones.length) return block("milestones", "Milestones", "framework", null, notWritten("docs/plan/PLAN.md § Milestones"));
  const cards = plan.milestones.map((milestone) =>
    el(
      "article",
      { class: `card milestone-card ${statusClass(milestone.status)}` },
      el("div", { class: "card-row" }, el("span", { class: "milestone-id" }, milestone.id), chip(milestone.status), milestone.mode ? chip(`${milestone.mode} mode`, "plain") : null),
      inline("p", milestone.name, { class: "card-title" }),
      inline("p", milestone.delivers),
      milestone.goal && milestone.goal !== milestone.delivers ? prose(milestone.goal, "prose muted") : null,
      milestone.includes.length ? el("ul", { class: "milestone-includes" }, milestone.includes.slice(0, 6).map((item) => inline("li", item.text))) : null,
      el("p", { class: "muted" }, milestone.dependsOn.length ? `Builds on ${milestone.dependsOnText.replace(/[*_`]/g, "")}` : "Builds on nothing: can start first"),
    ),
  );
  return block(
    "milestones",
    "Milestones",
    "framework",
    "The big, independent pieces, in the order they can be built. Each one is planned into tasks, built, checked and approved on its own.",
    diagramSlot(milestoneGraph(plan.milestones)),
    plan.parallel ? el("p", {}, el("strong", {}, "Can be built at the same time: "), inline("span", plan.parallel)) : null,
    el("div", { class: "grid wide" }, cards),
    plan.coverage.length ? el("div", {}, el("h3", {}, "Where each feature lands"), table(["Feature", "Milestone"], plan.coverage.map((row) => [row.feature, row.milestone]))) : null,
  );
}

const WORK_STEPS = [
  { name: "Plan", text: "Discovery, the docs and every milestone. You approve once.", who: "you approve" },
  { name: "Set up", text: "The starter app in the approved layout, checked automatically." },
  { name: "Prepare", text: "Every account, key and access the project needs, checked one by one.", who: "you provide" },
  { name: "Plan tasks", text: "Each milestone split into small tasks with clear checks.", who: "you approve" },
  { name: "Build", text: "Agents build ready tasks in parallel, one commit per task." },
  { name: "Verify", text: "Risky tasks get their own check; each finished milestone is checked as a whole, then the QA agent tries to break it." },
  { name: "Your QA", text: "You try what was built, with step-by-step instructions.", who: "you check" },
];

export function howTheWorkRuns(foundation) {
  return block(
    "work",
    "How the work runs",
    "tooling",
    "Plan, set up and prepare happen once; steps 4 to 7 repeat for every milestone. The steps marked for you are where the agents wait for you.",
    el(
      "ol",
      { class: "steps" },
      WORK_STEPS.map((step) => el("li", { class: `step${step.who ? " you" : ""}` }, el("strong", {}, step.name), el("span", {}, step.text), step.who ? el("span", { class: "who" }, step.who) : null)),
    ),
    foundation?.checks.length ? el("div", {}, el("h3", {}, "How we make sure it works"), table(["What", "Checked by", "When"], foundation.checks.map((row) => [row.what, row.by, row.when]))) : null,
  );
}

function checklistItem(item) {
  const meta = [item.kind, item.who && `Who: ${item.who}`, item.neededBy && `Needed by: ${item.neededBy}`].filter(Boolean).join(" · ");
  return el(
    "li",
    { class: item.provided ? "provided" : "" },
    el("span", { class: "tick", "aria-label": item.provided ? "provided" : "not provided yet" }, "✓"),
    el("span", {}, el("span", { class: "mono muted" }, item.id ? `${item.id} ` : ""), inline("span", item.name ?? item.text)),
    meta ? inline("span", meta, { class: "meta" }) : null,
    item.leadTime && !/^none/i.test(item.leadTime) ? inline("span", `⏳ ${item.leadTime}`, { class: "meta lead-time" }) : null,
  );
}

export function prerequisites(prerequisitesModel, foundation) {
  if (!prerequisitesModel) {
    if (foundation?.toProvide.length) {
      return block("prerequisites", "What you'll need to provide", "sign-in", "The full checklist, with steps, comes with the plan (docs/plan/PREREQUISITES.md).", el("ul", { class: "checklist" }, foundation.toProvide.map((item) => checklistItem({ text: item.text, provided: false }))));
    }
    return block("prerequisites", "What you'll need to provide", "sign-in", null, notWritten("docs/plan/PREREQUISITES.md"));
  }
  const { provided, total } = prerequisitesModel;
  const percent = total ? Math.round((provided / total) * 100) : 0;
  return block(
    "prerequisites",
    "What you'll need to provide",
    "sign-in",
    "Every account, key and access the agents can't create themselves. Building starts once every item is provided.",
    el(
      "div",
      { class: "progress" },
      el("strong", {}, `${provided} of ${total} provided`),
      el("div", { class: "progress-bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(total), "aria-valuenow": String(provided) }, el("span", { style: `width:${percent}%` })),
    ),
    prerequisitesModel.startNow.length
      ? el("div", { class: "callout warn" }, el("strong", {}, "Start these today: they take time"), el("ul", { class: "checklist" }, prerequisitesModel.startNow.map((item) => checklistItem({ text: item.text, provided: item.provided }))))
      : null,
    prerequisitesModel.groups.map((group) => el("div", {}, inline("h3", group.heading), el("ul", { class: "checklist" }, group.items.map(checklistItem)))),
  );
}

export function openQuestions(questions) {
  if (!questions.length) return null;
  const source = (path) => path.replace(/^docs\//, "").replace(/\/MILESTONE\.md$/, "");
  return block(
    "questions",
    "Open questions",
    "generic",
    "Still to decide. Answer them in Claude Code; the planner updates the docs.",
    el("ul", { class: "questions" }, questions.map((question) => el("li", {}, inline("span", question.text), el("span", { class: "source" }, source(question.source))))),
  );
}
