// Turns the plan docs (the Markdown from /docs.json) into the model the overview page draws.
// Every reader is tolerant: a missing file or section gives null or an empty list, never an error.

import {
  cell,
  fencedBlocks,
  findSection,
  findSubsection,
  firstTable,
  headerFields,
  labelledParagraph,
  leadText,
  milestoneIds,
  parseBullets,
  parseTables,
  plainText,
  proseOnly,
  realRows,
  splitDocument,
} from "./overview-parse.js";

export const DOC_PATHS = {
  plan: "docs/plan/PLAN.md",
  prerequisites: "docs/plan/PREREQUISITES.md",
  foundation: "docs/discovery/foundation.md",
  prd: "docs/constitution/PRD.md",
  tech: "docs/constitution/Tech.md",
  db: "docs/constitution/DB.md",
};

/** True when a file is still the untouched template (its status line says "Template"). */
function isTemplate(markdown) {
  return /\*\*Status:\*\*\s*🟡?\s*Template/i.test(markdown ?? "");
}

function readPrd(markdown) {
  if (!markdown || isTemplate(markdown)) return null;
  const document = splitDocument(markdown);
  const features = findSection(document, "key features");
  const featureGroup = (name) =>
    realRows(firstTable(findSubsection(features, name)?.body)).map((row) => ({
      area: cell(row, "area", "feature"),
      what: cell(row, "what a user can do", "what"),
      details: cell(row, "details"),
    }));
  return {
    title: document.title?.replace(/^PRD:\s*/i, "") ?? null,
    what: proseOnly(findSection(document, "what we're building", "what we are building")?.body ?? ""),
    users: realRows(firstTable(findSection(document, "who it's for", "who it is for")?.body)).map((row) => ({
      user: cell(row, "user"),
      need: cell(row, "what they need"),
      use: cell(row, "how they use"),
    })),
    businessModel: proseOnly(findSection(document, "business model")?.body ?? ""),
    features: {
      live: featureGroup("live"),
      inProgress: featureGroup("in progress"),
      planned: featureGroup("planned"),
    },
    coreFlow: findSubsection(features, "core flow")?.body ?? "",
    outOfScope: parseBullets(findSection(document, "out of scope")?.body),
    success: findSection(document, "how we measure success")?.body ?? "",
  };
}

function readFoundation(markdown) {
  if (!markdown) return null;
  const document = splitDocument(markdown);
  const paragraph = findSection(document, "in one paragraph")?.body ?? "";
  const fitCheck = labelledParagraph(paragraph, "Fit check");
  const where = findSection(document, "where it runs");
  const environments = findSection(document, "environments");
  const layout = findSection(document, "code layout");
  return {
    title: document.title?.replace(/^Foundation:\s*/i, "") ?? null,
    status: headerFields(markdown).status ?? null,
    summary: proseOnly(paragraph.replace(/\*\*Fit check:?\*\*:?[\s\S]*?(?:\n\s*\n|$)/i, "")),
    fitCheck,
    surfaces: realRows(firstTable(findSection(document, "surfaces")?.body)).map((row) => ({
      surface: cell(row, "surface"),
      who: cell(row, "who uses"),
      device: cell(row, "device"),
      address: cell(row, "address"),
    })),
    whereDiagram: fencedBlocks(where?.body).find((block) => block.lang === "mermaid")?.code ?? null,
    whereNotes: parseBullets(where?.body),
    pieces: realRows(firstTable(findSection(document, "what it's made of", "what it is made of")?.body)).map((row) => ({
      name: cell(row, "piece"),
      does: cell(row, "what it does"),
      why: cell(row, "why"),
      cost: cell(row, "cost"),
      status: cell(row, "status"),
      version: "",
    })),
    layoutText: proseOnly(layout?.body ?? ""),
    layoutTree: fencedBlocks(layout?.body).find((block) => block.lang !== "mermaid")?.code ?? null,
    environmentsDiagram: fencedBlocks(environments?.body).find((block) => block.lang === "mermaid")?.code ?? null,
    environments: realRows(firstTable(environments?.body)).map((row) => ({
      name: cell(row, "environment"),
      where: cell(row, "where"),
      purpose: cell(row, "what it's for", "what it is for", "purpose"),
      data: cell(row, "data"),
      outside: cell(row, "outside", "payments"),
    })),
    environmentsText: proseOnly(environments?.body ?? ""),
    checks: realRows(firstTable(findSection(document, "how we make sure")?.body)).map((row) => ({
      what: cell(row, "what"),
      by: cell(row, "checked by"),
      when: cell(row, "when"),
    })),
    toProvide: parseBullets(findSection(document, "what you'll need", "what you will need")?.body),
  };
}

function readTech(markdown) {
  if (!markdown) return null;
  const document = splitDocument(markdown);
  return {
    // Template rows ("Framework | TBD") aren't choices yet.
    stack: realRows(firstTable(findSection(document, "tech stack")?.body))
      .filter((row) => !/^(tbd|—|-)?$/i.test(plainText(cell(row, "choice"))))
      .map((row) => ({
      piece: cell(row, "piece"),
      choice: cell(row, "choice"),
      // A template's placeholder ({{next}}) is filled at setup, after the plan is approved.
      version: /\{\{/.test(cell(row, "version")) ? "set at setup" : cell(row, "version"),
      status: cell(row, "status"),
      whatFor: cell(row, "what for"),
    })),
  };
}

function readDb(markdown) {
  if (!markdown || isTemplate(markdown)) return null;
  const document = splitDocument(markdown);
  const diagram = fencedBlocks(markdown).find((block) => block.lang === "mermaid" && /erDiagram/.test(block.code))?.code ?? null;
  const status = headerFields(markdown).status ?? "";
  const settled = /🟢|final|complete|live/i.test(status);
  const tablesSection = findSection(document, "tables and columns");
  return {
    diagram,
    draft: !settled,
    status,
    tables: parseTables(tablesSection?.body)
      .flatMap((table) => realRows(table))
      .filter((row) => cell(row, "table"))
      .map((row) => ({ table: cell(row, "table"), row: cell(row, "what a row is", "what"), access: cell(row, "owner", "access") })),
    rules: parseBullets(findSubsection(tablesSection, "rules")?.body),
  };
}

function readMilestoneFiles(files) {
  const byId = new Map();
  for (const [relativePath, markdown] of Object.entries(files)) {
    const match = relativePath.match(/^docs\/plan\/(M\d+)[^/]*\/MILESTONE\.md$/);
    if (!match || !markdown) continue;
    const document = splitDocument(markdown);
    const fields = headerFields(markdown);
    byId.set(match[1], {
      title: document.title?.replace(/^M\d+\s*[—–:-]\s*/, "") ?? match[1],
      status: fields.status ?? "",
      mode: fields.mode ?? "",
      goal: proseOnly(findSection(document, "goal")?.body ?? ""),
      includes: parseBullets(findSection(document, "includes", "objectives")?.body),
    });
  }
  return byId;
}

function readPlan(markdown, files) {
  const details = readMilestoneFiles(files);
  if (!markdown) {
    // No PLAN.md yet, but milestone folders exist: show them from their own files.
    if (!details.size) return null;
    const milestones = [...details].map(([id, detail]) => ({
      id,
      name: detail.title,
      mode: detail.mode,
      status: detail.status,
      delivers: detail.goal,
      dependsOnText: "",
      dependsOn: [],
      goal: "",
      includes: detail.includes,
    }));
    return { title: null, status: "", defaultMode: "", intro: "", milestones, parallel: "", coverage: [] };
  }
  const document = splitDocument(markdown);
  const fields = headerFields(markdown);
  const milestonesSection = findSection(document, "milestones");
  const parallelLine = (milestonesSection?.body ?? "").match(/Can be built at the same time:\s*(.*)/i)?.[1]?.trim() ?? "";
  const milestones = realRows(firstTable(milestonesSection?.body)).map((row) => {
    const id = plainText(cell(row, "id"));
    const dependsOnText = cell(row, "depends on");
    return {
      id,
      name: cell(row, "milestone"),
      mode: cell(row, "mode"),
      status: cell(row, "status"),
      delivers: cell(row, "what it delivers"),
      dependsOnText,
      dependsOn: milestoneIds(dependsOnText).filter((other) => other !== id),
      goal: details.get(id)?.goal ?? "",
      includes: details.get(id)?.includes ?? [],
    };
  });
  return {
    title: document.title?.replace(/^Plan:\s*/i, "") ?? null,
    status: fields.status ?? "",
    defaultMode: fields["default mode"] ?? "",
    intro: proseOnly(document.preamble.split("\n").filter((line) => !line.includes("**Status:**")).join("\n")),
    milestones,
    parallel: parallelLine,
    coverage: realRows(firstTable(findSection(document, "coverage")?.body)).map((row) => ({
      feature: cell(row, "prd feature", "feature"),
      milestone: cell(row, "milestone"),
    })),
  };
}

function readItemFields(body) {
  const fields = {};
  let provided = null;
  for (const item of parseBullets(body)) {
    if (item.checked !== null && /provided/i.test(item.text)) provided = item.checked;
    const match = item.text.match(/^\*\*([^*]+?):?\*\*:?\s*(.*)$/);
    if (match) fields[match[1].replace(/:$/, "").trim().toLowerCase()] = match[2].trim();
  }
  return { fields, provided: provided === true };
}

function readPrerequisites(markdown) {
  if (!markdown) return null;
  const document = splitDocument(markdown);
  const items = [];
  const groups = [];
  for (const section of document.sections) {
    if (/^start now/.test(section.key) || /^open questions/.test(section.key)) continue;
    const group = { heading: section.heading, items: [] };
    for (const sub of section.subsections) {
      const match = sub.heading.match(/^(P\d+)\s*[—–:-]\s*(.*)$/);
      if (!match) continue;
      const { fields, provided } = readItemFields(sub.body);
      const item = { id: match[1], name: match[2], provided, kind: fields.kind ?? "", who: fields.who ?? "", neededBy: fields["needed by"] ?? "", leadTime: fields["lead time"] ?? "", cost: fields["plan and cost"] ?? "" };
      group.items.push(item);
      items.push(item);
    }
    if (group.items.length) groups.push(group);
  }
  const startNow = parseBullets(findSection(document, "start now")?.body).map((bullet) => {
    const id = bullet.text.match(/^\**(P\d+)\**/)?.[1] ?? null;
    return { id, text: bullet.text, provided: items.find((item) => item.id === id)?.provided ?? false };
  });
  const providedLine = markdown.match(/\*\*Provided:\*\*\s*(\d+)\s*of\s*(\d+)/i);
  return {
    items,
    groups,
    startNow,
    provided: items.length ? items.filter((item) => item.provided).length : Number(providedLine?.[1] ?? 0),
    total: items.length || Number(providedLine?.[2] ?? 0),
  };
}

function readOpenQuestions(files) {
  const questions = [];
  for (const [relativePath, markdown] of Object.entries(files)) {
    if (!markdown || isTemplate(markdown)) continue;
    const section = findSection(splitDocument(markdown), "open questions");
    for (const bullet of parseBullets(section?.body)) questions.push({ source: relativePath, text: bullet.text });
  }
  return questions;
}

/** The whole model the page renders. `files` maps a repo-relative path to its Markdown or null. */
export function buildOverviewModel(files) {
  const foundation = readFoundation(files[DOC_PATHS.foundation]);
  const tech = readTech(files[DOC_PATHS.tech]);
  if (foundation && tech) {
    for (const piece of foundation.pieces) {
      const name = plainText(piece.name).toLowerCase();
      // A row that groups several technologies ("pnpm, ESLint, Prettier") gets no single version.
      if (/[,+&]|\band\b/.test(name)) continue;
      const match = tech.stack.find((row) => row.choice && name.includes(plainText(row.choice).split(/[\s(,:]/)[0].toLowerCase()));
      if (match?.version && !/\{\{/.test(match.version)) piece.version = match.version;
    }
  }
  const plan = readPlan(files[DOC_PATHS.plan], files);
  return {
    project: plan?.title ?? foundation?.title ?? readPrd(files[DOC_PATHS.prd])?.title ?? "Your project",
    plan,
    prd: readPrd(files[DOC_PATHS.prd]),
    foundation,
    tech,
    db: readDb(files[DOC_PATHS.db]),
    prerequisites: readPrerequisites(files[DOC_PATHS.prerequisites]),
    openQuestions: readOpenQuestions(files),
  };
}
