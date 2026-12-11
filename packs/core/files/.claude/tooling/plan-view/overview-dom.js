// Small DOM helpers shared by the overview's sections: elements, Markdown, chips, section frames.

import { categorySvg } from "./tech-icons.js";

const libraries = { marked: null, purify: null };

/** Markdown libraries, loaded by overview.js; without them text is shown plain. */
export function useMarkdownLibraries(marked, purify) {
  libraries.marked = marked;
  libraries.purify = purify;
}

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

function sanitize(html) {
  return libraries.purify ? libraries.purify.sanitize(html) : html;
}

/** Block Markdown → sanitized HTML. */
export function markdownHtml(text) {
  if (!text) return "";
  if (!libraries.marked) return escapeHtml(text).split(/\n\s*\n/).map((paragraph) => `<p>${paragraph}</p>`).join("");
  return sanitize(libraries.marked.parse(text, { gfm: true }));
}

/** Inline Markdown (a table cell, a bullet) → sanitized HTML. */
export function inlineHtml(text) {
  if (!text) return "";
  if (!libraries.marked) return escapeHtml(text);
  return sanitize(libraries.marked.parseInline(text, { gfm: true }));
}

/** `el("p", { class: "x" }, "text", child)`: strings become text nodes, `{ html }` sets markup. */
export function el(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined || value === false) continue;
    if (name === "html") element.innerHTML = value;
    else element.setAttribute(name, value === true ? "" : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    element.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return element;
}

export function prose(text, className = "prose") {
  return el("div", { class: className, html: markdownHtml(text) });
}

export function inline(tag, text, attributes = {}) {
  return el(tag, { ...attributes, html: inlineHtml(text) });
}

export function notWritten(what) {
  return el("p", { class: "note" }, `Not written yet: ${what}.`);
}

/** A status chip. The class follows the words in the status: draft, approved, verified, done, decided, template, proposed. */
export function chip(text, kind = null) {
  const plain = String(text ?? "").replace(/[*_`]/g, "").trim();
  if (!plain) return null;
  const lower = plain.toLowerCase();
  const detected =
    kind ??
    (/done|🟢/.test(lower) ? "done"
      : /verified|🟣/.test(lower) ? "verified"
      : /approved|🔵/.test(lower) ? "approved"
      : /template/.test(lower) ? "template"
      : /decided/.test(lower) ? "decided"
      : /proposed|draft|🟡/.test(lower) ? (/draft/.test(lower) ? "draft" : "proposed")
      : "plain");
  return el("span", { class: `chip ${detected}` }, plain.replace(/[🟡🔵🟣🟢⚪🔴]\s*/gu, ""));
}

/** A section frame: `<section id><h2>icon title</h2><p lead>…</p>…</section>`. */
export function block(id, title, iconCategory, lead, ...children) {
  const icon = el("span", { class: "section-icon", "aria-hidden": "true", html: categorySvg(iconCategory) });
  return el(
    "section",
    { class: "block", id, "aria-labelledby": `${id}-title` },
    el("h2", { id: `${id}-title`, "data-title": title }, icon, title),
    lead ? el("p", { class: "block-lead" }, lead) : null,
    ...children,
  );
}

/** A plain table from rows of cells (inline Markdown in every cell). */
export function table(headers, rows) {
  return el(
    "div",
    { class: "table-wrap" },
    el(
      "table",
      {},
      el("thead", {}, el("tr", {}, headers.map((header) => el("th", { scope: "col" }, header)))),
      el("tbody", {}, rows.map((cells) => el("tr", {}, cells.map((value) => inline("td", value))))),
    ),
  );
}

/** An element waiting for a diagram; overview.js draws every placeholder once the page is in the DOM. */
export function diagramSlot(code) {
  const slot = el("div", { class: "diagram", "data-diagram": "" });
  slot.diagramCode = code;
  return slot;
}
