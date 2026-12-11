// Small, tolerant readers for the plan's Markdown: headings, sections, tables, bullets, fenced blocks.
// Pure functions with no browser or Node APIs, so the page and a quick `node` check share them.

/** "## 1. What we're building and why" → "what we're building and why" */
export function normalizeHeading(text) {
  return text
    .replace(/^#+\s*/, "")
    .replace(/^\d+(\.\d+)*\.?\s+/, "")
    .replace(/[*_`]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Splits a document into its `# ` title, the text before the first `## `, and its sections.
 * Each `## ` section keeps its body and its `### ` subsections. Headings inside fenced code are ignored.
 */
export function splitDocument(markdown) {
  const document = { title: null, preamble: "", sections: [] };
  if (!markdown) return document;
  let fence = null;
  let section = null;
  let subsection = null;
  const preambleLines = [];

  for (const line of markdown.split("\n")) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      if (fence === null) fence = fenceMatch[1];
      else if (line.trim().startsWith(fence)) fence = null;
    }
    const isHeading = fence === null && !fenceMatch;
    if (isHeading && /^# /.test(line) && document.title === null && !section) {
      document.title = line.replace(/^# /, "").trim();
      continue;
    }
    if (isHeading && /^## /.test(line)) {
      section = { heading: line.replace(/^## /, "").trim(), key: normalizeHeading(line), lines: [], subsections: [] };
      subsection = null;
      document.sections.push(section);
      continue;
    }
    if (isHeading && /^### /.test(line) && section) {
      subsection = { heading: line.replace(/^### /, "").trim(), key: normalizeHeading(line), lines: [] };
      section.subsections.push(subsection);
      section.lines.push(line);
      continue;
    }
    if (subsection) subsection.lines.push(line);
    if (section) section.lines.push(line);
    else preambleLines.push(line);
  }

  document.preamble = preambleLines.join("\n").trim();
  for (const each of document.sections) {
    each.body = each.lines.join("\n").trim();
    for (const sub of each.subsections) sub.body = sub.lines.join("\n").trim();
  }
  return document;
}

/** The first section whose heading starts with one of the names (normalized), or null. */
export function findSection(document, ...names) {
  const wanted = names.map(normalizeHeading);
  return document.sections.find((section) => wanted.some((name) => section.key.startsWith(name))) ?? null;
}

export function findSubsection(section, ...names) {
  if (!section) return null;
  const wanted = names.map(normalizeHeading);
  return section.subsections.find((sub) => wanted.some((name) => sub.key.startsWith(name))) ?? null;
}

/** The section's own text, before its first `### `. */
export function leadText(section) {
  if (!section) return "";
  const lines = [];
  for (const line of section.lines) {
    if (/^### /.test(line)) break;
    lines.push(line);
  }
  return lines.join("\n").trim();
}

/** Text without tables, fenced blocks and bullet lists: the prose of a section. */
export function proseOnly(text) {
  return removeFencedBlocks(text)
    .split("\n")
    .filter((line) => !/^\s*\|/.test(line) && !/^\s*[-*]\s/.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitRow(line) {
  const cells = [];
  let current = "";
  const body = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  for (let index = 0; index < body.length; index += 1) {
    const character = body[index];
    if (character === "\\" && body[index + 1] === "|") {
      current += "|";
      index += 1;
    } else if (character === "|") {
      cells.push(current.trim());
      current = "";
    } else current += character;
  }
  cells.push(current.trim());
  return cells;
}

/** Every GFM table in the text: `{ headers, rows }`, each row an object keyed by header (and by lowercased header). */
export function parseTables(text) {
  const tables = [];
  const lines = removeFencedBlocks(text ?? "").split("\n");
  for (let index = 0; index < lines.length - 1; index += 1) {
    const isHeader = /^\s*\|/.test(lines[index]) && /^\s*\|?\s*:?-{2,}/.test(lines[index + 1]);
    if (!isHeader) continue;
    const headers = splitRow(lines[index]);
    const rows = [];
    let rowIndex = index + 2;
    while (rowIndex < lines.length && /^\s*\|/.test(lines[rowIndex])) {
      const cells = splitRow(lines[rowIndex]);
      const row = { cells };
      headers.forEach((header, column) => {
        row[header] = cells[column] ?? "";
        row[header.toLowerCase()] = cells[column] ?? "";
      });
      rows.push(row);
      rowIndex += 1;
    }
    tables.push({ headers, rows });
    index = rowIndex - 1;
  }
  return tables;
}

export function firstTable(text) {
  return parseTables(text)[0] ?? null;
}

/** A row's cell by the first header that starts with one of the names (case-insensitive). */
export function cell(row, ...names) {
  if (!row) return "";
  const keys = Object.keys(row).filter((key) => key !== "cells");
  for (const name of names) {
    const wanted = name.toLowerCase();
    const key = keys.find((candidate) => candidate.toLowerCase().startsWith(wanted));
    if (key !== undefined) return row[key];
  }
  return "";
}

/** Rows that are only template placeholders ("TBD" and empty cells) are dropped. */
export function realRows(table) {
  if (!table) return [];
  return table.rows.filter((row) => row.cells.some((value) => value && !/^(tbd|—|-)$/i.test(value)) && !/^tbd$/i.test(row.cells[0] ?? ""));
}

/** Top-level bullet items (`- ` or `* `), with continuation lines joined. Checkboxes are kept as `checked`. */
export function parseBullets(text) {
  const items = [];
  for (const line of removeFencedBlocks(text ?? "").split("\n")) {
    const match = line.match(/^[-*]\s+(.*)$/);
    if (match) {
      const box = match[1].match(/^\[( |x|X)\]\s*(.*)$/);
      items.push(box ? { text: box[2], checked: box[1].toLowerCase() === "x" } : { text: match[1], checked: null });
    } else if (items.length && /^\s{2,}\S/.test(line)) {
      items[items.length - 1].text += ` ${line.trim()}`;
    }
  }
  return items.filter((item) => item.text && !/^tbd\.?$/i.test(item.text.trim()));
}

/** Fenced blocks with their language: `[{ lang, code }]`. */
export function fencedBlocks(text) {
  const blocks = [];
  const pattern = /^(```+|~~~+)\s*([\w-]*)[^\n]*\n([\s\S]*?)^\1\s*$/gm;
  for (const match of (text ?? "").matchAll(pattern)) blocks.push({ lang: match[2].toLowerCase(), code: match[3].replace(/\n$/, "") });
  return blocks;
}

export function removeFencedBlocks(text) {
  return (text ?? "").replace(/^(```+|~~~+)[^\n]*\n[\s\S]*?^\1\s*$/gm, "");
}

/** `**Status:** 🟡 Draft · **Default mode:** full` → `{ status: "🟡 Draft", "default mode": "full" }` (first line that has the label). */
export function headerFields(markdown, firstLabel = "Status") {
  const line = (markdown ?? "").split("\n").find((candidate) => candidate.includes(`**${firstLabel}:**`));
  if (!line) return {};
  const fields = {};
  for (const part of line.split(/\s+·\s+/)) {
    const match = part.match(/\*\*([^*]+):\*\*\s*(.*)$/);
    if (match) fields[match[1].trim().toLowerCase()] = match[2].trim();
  }
  return fields;
}

/** A bold label inside a text: `**Fit check:** …` → "…" (to the end of its paragraph). */
export function labelledParagraph(text, label) {
  const pattern = new RegExp(`\\*\\*${label}:?\\*\\*:?\\s*([\\s\\S]*?)(?:\\n\\s*\\n|$)`, "i");
  return (text ?? "").match(pattern)?.[1]?.trim() ?? "";
}

/** Strips Markdown emphasis and links for plain-text uses (search, keyword matching, ids). */
export function plainText(text) {
  return (text ?? "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, "$1")
    .replace(/<[^>]+>/g, "")
    .trim();
}

/** Milestone IDs mentioned in a text, in order and without repeats. */
export function milestoneIds(text) {
  return [...new Set((text ?? "").match(/\bM\d{2,}\b/g) ?? [])];
}
