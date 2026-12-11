// Overview sections about the product and how it's built: what we're building, surfaces and where it
// runs, technology, code layout, environments, database.

import { plainText } from "./overview-parse.js";
import { block, chip, diagramSlot, el, inline, notWritten, prose, table } from "./overview-dom.js";
import { fillTechIcon } from "./tech-icons.js";

export function whatWeBuild(prd) {
  if (!prd) return block("product", "What we're building", "framework", null, notWritten("docs/constitution/PRD.md"));
  // Only the groups that have features: a new project has only "Planned".
  const featureGroups = [
    ["Live", prd.features.live],
    ["In progress", prd.features.inProgress],
    ["Planned", prd.features.planned],
  ]
    .filter(([, features]) => features.length)
    .map(([title, features]) =>
      el(
        "div",
        {},
        el("h3", {}, `Features: ${title.toLowerCase()}`),
        el("ul", { class: "feature-list grid" }, features.map((feature) => el("li", {}, inline("strong", feature.area || feature.what), feature.area ? inline("span", feature.what) : null))),
      ),
    );
  return block(
    "product",
    "What we're building",
    "framework",
    null,
    prd.what ? prose(prd.what) : notWritten("PRD § 1"),
    prd.users.length
      ? el(
          "div",
          {},
          el("h3", {}, "Who it's for"),
          el("div", { class: "grid" }, prd.users.map((user) => el("article", { class: "card" }, inline("p", user.user, { class: "card-title" }), inline("p", user.need), user.use ? inline("p", user.use, { class: "muted" }) : null))),
        )
      : null,
    prd.businessModel ? el("div", {}, el("h3", {}, "Business model"), prose(prd.businessModel)) : null,
    featureGroups,
    prd.coreFlow ? el("div", {}, el("h3", {}, "The main flow"), prose(prd.coreFlow)) : null,
    prd.outOfScope.length ? el("div", {}, el("h3", {}, "Not in this phase"), el("ul", { class: "prose" }, prd.outOfScope.map((item) => inline("li", item.text)))) : null,
    prd.success ? el("div", {}, el("h3", {}, "How we measure success"), prose(prd.success)) : null,
  );
}

export function surfacesAndWhere(foundation) {
  if (!foundation) return block("where", "Surfaces and where it runs", "hosting", null, notWritten("docs/discovery/foundation.md"));
  return block(
    "where",
    "Surfaces and where it runs",
    "hosting",
    null,
    foundation.summary ? prose(foundation.summary) : null,
    foundation.fitCheck ? el("div", { class: "callout" }, el("strong", {}, "Fit check"), prose(foundation.fitCheck.charAt(0).toUpperCase() + foundation.fitCheck.slice(1))) : null,
    foundation.surfaces.length
      ? el(
          "div",
          {},
          el("h3", {}, "Surfaces: the faces of the product"),
          el(
            "div",
            { class: "grid" },
            foundation.surfaces.map((surface) =>
              el(
                "article",
                { class: "card" },
                inline("p", surface.surface, { class: "card-title" }),
                el("dl", { class: "kv" }, el("dt", {}, "Who"), inline("dd", surface.who), el("dt", {}, "Device"), inline("dd", surface.device), el("dt", {}, "Address"), inline("dd", surface.address)),
              ),
            ),
          ),
        )
      : null,
    foundation.whereDiagram ? diagramSlot(foundation.whereDiagram) : notWritten("foundation § Where it runs (diagram)"),
    foundation.whereNotes.length ? el("ul", { class: "prose" }, foundation.whereNotes.map((item) => inline("li", item.text))) : null,
  );
}

function techCard(piece) {
  const icon = el("div", { class: "tech-icon" });
  fillTechIcon(icon, plainText(piece.name), `${piece.does} ${piece.why}`);
  return el(
    "article",
    { class: "card tech-card" },
    icon,
    el("div", { class: "tech-head" }, inline("p", piece.name, { class: "card-title" }), piece.version ? el("span", { class: "mono muted" }, piece.version) : null, chip(piece.status)),
    el(
      "div",
      { class: "tech-body" },
      piece.does ? inline("p", piece.does) : null,
      piece.why ? inline("p", piece.why, { class: "tech-why" }) : null,
      piece.cost ? el("p", { class: "tech-cost" }, "Cost: ", inline("span", piece.cost)) : null,
    ),
  );
}

export function technology(foundation, tech) {
  let pieces = foundation?.pieces ?? [];
  let lead = "Every piece the app is made of: what it does for you, why this one, and what it costs.";
  if (!pieces.length && tech?.stack.length) {
    pieces = tech.stack.map((row) => ({ name: row.choice || row.piece, does: row.whatFor || row.piece, why: "", cost: "", status: row.status, version: /\{\{/.test(row.version) ? "" : row.version }));
    lead = "From Tech.md § 1. The foundation document adds what each piece does for you, why, and its cost.";
  }
  if (!pieces.length) return block("technology", "Technology", "framework", null, notWritten("foundation § What it's made of, or Tech.md § 1"));
  return block("technology", "Technology", "framework", lead, el("div", { class: "grid wide" }, pieces.map(techCard)));
}

export function codeLayout(foundation) {
  if (!foundation?.layoutText && !foundation?.layoutTree) return null;
  return block(
    "layout",
    "Code layout",
    "storage",
    null,
    foundation.layoutText ? prose(foundation.layoutText) : null,
    foundation.layoutTree ? el("pre", { class: "code" }, foundation.layoutTree) : null,
  );
}

export function environments(foundation) {
  if (!foundation || (!foundation.environments.length && !foundation.environmentsDiagram)) {
    return block("environments", "Environments", "hosting", null, notWritten("foundation § Environments"));
  }
  return block(
    "environments",
    "Environments",
    "hosting",
    "Where the app runs while it's built, tried and used. Nothing reaches real users without your approval.",
    foundation.environmentsDiagram ? diagramSlot(foundation.environmentsDiagram) : null,
    foundation.environments.length
      ? el(
          "div",
          { class: "grid" },
          foundation.environments.map((environment) =>
            el(
              "article",
              { class: "card" },
              inline("p", environment.name, { class: "card-title" }),
              environment.purpose ? inline("p", environment.purpose) : null,
              el(
                "dl",
                { class: "kv" },
                environment.where ? [el("dt", {}, "Where"), inline("dd", environment.where)] : null,
                environment.data ? [el("dt", {}, "Data"), inline("dd", environment.data)] : null,
                environment.outside ? [el("dt", {}, "Outside"), inline("dd", environment.outside)] : null,
              ),
            ),
          ),
        )
      : null,
    foundation.environmentsText ? prose(foundation.environmentsText) : null,
  );
}

export function database(db) {
  if (!db) return block("database", "Database", "database", null, notWritten("docs/constitution/DB.md"));
  return block(
    "database",
    "Database",
    "database",
    "What the app remembers, and how the pieces connect.",
    db.draft ? el("div", { class: "callout warn" }, el("strong", {}, "Draft"), el("p", {}, "The core tables are known from discovery. Every column, type and index is settled per milestone, when its tasks are planned.")) : null,
    db.diagram ? diagramSlot(db.diagram) : notWritten("DB.md § Core tables (an erDiagram)"),
    db.tables.length ? table(["Table", "What a row is", "Who can see or change it"], db.tables.map((row) => [row.table, row.row, row.access])) : null,
    db.rules.length ? el("div", {}, el("h3", {}, "Rules that always hold"), el("ul", { class: "prose" }, db.rules.map((rule) => inline("li", rule.text)))) : null,
  );
}
