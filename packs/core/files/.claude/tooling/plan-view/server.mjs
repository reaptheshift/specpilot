#!/usr/bin/env node
// plan-view: a read-only local server that turns docs/plan/ and git into /state.json
// and serves the 3D page next to it, plus the plan overview (/overview, from /docs.json) and the world (/world).
// Node 20+, built-in modules only.
//
//   node .claude/tooling/plan-view/server.mjs [--port 4173] [--root <repo root>]

import http from "node:http";
import { execFile } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const TOOL_DIR = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(TOOL_DIR, "assets");

const TASK_STATUSES = ["TODO", "REVIEW", "REWORK", "QA", "DONE", "BLOCKED"];
const TASK_FILE_PATTERN = new RegExp(`^(T\\d{3,})_(.+)\\.(${TASK_STATUSES.join("|")})\\.md$`);
const TASK_LIKE_FILE_PATTERN = /^T\d+_.*\.md$/;
const ROLE_BY_COPY_STATUS = {
  TODO: "implementer",
  REVIEW: "verifier",
  REWORK: "reworker",
  QA: "landing",
  DONE: "landing",
  BLOCKED: "blocked",
};
// In the shared checkout /autopilot writes who works where to this file (.evidence/ is gitignored).
const SHARED_AGENTS_FILE = path.join(".evidence", "agents.json");
const SHARED_AGENT_ROLES = ["implementer", "verifier", "reworker"];
const SHARED_AGENTS_STALE_MS = 3 * 60 * 60 * 1000;

const STATIC_FILES = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/task-shapes.js": ["task-shapes.js", "text/javascript; charset=utf-8"],
  "/figures.js": ["figures.js", "text/javascript; charset=utf-8"],
  "/effects.js": ["effects.js", "text/javascript; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
  "/overview": ["overview.html", "text/html; charset=utf-8"],
  "/overview.html": ["overview.html", "text/html; charset=utf-8"],
  "/overview.js": ["overview.js", "text/javascript; charset=utf-8"],
  "/overview-parse.js": ["overview-parse.js", "text/javascript; charset=utf-8"],
  "/overview-model.js": ["overview-model.js", "text/javascript; charset=utf-8"],
  "/overview-dom.js": ["overview-dom.js", "text/javascript; charset=utf-8"],
  "/overview-product.js": ["overview-product.js", "text/javascript; charset=utf-8"],
  "/overview-plan.js": ["overview-plan.js", "text/javascript; charset=utf-8"],
  "/overview-diagrams.js": ["overview-diagrams.js", "text/javascript; charset=utf-8"],
  "/tech-icons.js": ["tech-icons.js", "text/javascript; charset=utf-8"],
  "/overview.css": ["overview.css", "text/css; charset=utf-8"],
  "/world": ["world.html", "text/html; charset=utf-8"],
  "/world.html": ["world.html", "text/html; charset=utf-8"],
  "/world.css": ["world.css", "text/css; charset=utf-8"],
  "/world.js": ["world.js", "text/javascript; charset=utf-8"],
  "/world-art.js": ["world-art.js", "text/javascript; charset=utf-8"],
  "/world-model.js": ["world-model.js", "text/javascript; charset=utf-8"],
  "/world-sim.js": ["world-sim.js", "text/javascript; charset=utf-8"],
  "/world-sprites.js": ["world-sprites.js", "text/javascript; charset=utf-8"],
  "/world-voice.js": ["world-voice.js", "text/javascript; charset=utf-8"],
};

// The plan docs the overview page renders. Milestone files are added per folder (docs/plan/M*/MILESTONE.md).
const OVERVIEW_DOCS = [
  "docs/plan/PLAN.md",
  "docs/plan/PREREQUISITES.md",
  "docs/discovery/foundation.md",
  "docs/constitution/PRD.md",
  "docs/constitution/Tech.md",
  "docs/constitution/DB.md",
];
const ASSET_TYPES = {
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
};

// ---------------------------------------------------------------- arguments

function parseArguments(argv) {
  const options = { port: 4173, root: null, example: false };
  for (let index = 0; index < argv.length; index += 1) {
    const [flag, inlineValue] = argv[index].split("=", 2);
    const takeValue = () => inlineValue ?? argv[++index];
    if (flag === "--port") options.port = Number.parseInt(takeValue(), 10);
    else if (flag === "--root") options.root = takeValue();
    else if (flag === "--example") options.example = true;
    else if (flag === "--help" || flag === "-h") {
      console.log("Usage: node server.mjs [--port 4173] [--root <repo root> | --example]");
      process.exit(0);
    } else {
      console.error(`plan-view: unknown argument ${argv[index]}`);
      process.exit(2);
    }
  }
  if (!Number.isInteger(options.port) || options.port < 1 || options.port > 65535) {
    console.error("plan-view: --port needs a number between 1 and 65535");
    process.exit(2);
  }
  return options;
}

async function resolveRepositoryRoot(requestedRoot) {
  if (requestedRoot) return path.resolve(requestedRoot);
  try {
    const { stdout } = await execFileAsync("git", ["rev-parse", "--show-toplevel"], { timeout: 5000 });
    return stdout.trim();
  } catch {
    return process.cwd();
  }
}

// ---------------------------------------------------------------- small file helpers

async function readTextOrNull(filePath) {
  try {
    return await readFile(filePath, "utf8");
  } catch {
    return null;
  }
}

async function listDirectory(directoryPath) {
  try {
    return await readdir(directoryPath, { withFileTypes: true });
  } catch {
    return [];
  }
}

async function pathExists(targetPath) {
  try {
    await stat(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function runGit(root, gitArguments) {
  const { stdout } = await execFileAsync("git", gitArguments, { cwd: root, timeout: 8000, maxBuffer: 4 * 1024 * 1024 });
  return stdout;
}

// ---------------------------------------------------------------- markdown parsing

const ID_PREFIX_PATTERN = /^#\s+(?:M\d+(?:\/O\d+)?|O\d+|T\d+)\s*[—–:-]\s*/;

function readHeading(markdown) {
  const headingLine = markdown.split("\n").find((line) => line.startsWith("# "));
  if (!headingLine) return null;
  return headingLine.replace(ID_PREFIX_PATTERN, "").replace(/^#\s+/, "").trim();
}

// "**Status:** 🔵 Approved · **Mode:** full" → { status: "🔵 Approved", mode: "full" }
function readHeaderFields(markdown, requiredKey) {
  const lines = markdown.split("\n").slice(0, 40);
  const headerLine = lines.find((line) => line.includes(`**${requiredKey}:**`));
  if (!headerLine) return null;
  const fields = {};
  for (const segment of headerLine.split(" · ")) {
    const match = segment.match(/\*\*([^*]+?):\*\*\s*(.*)$/);
    if (match) fields[match[1].trim().toLowerCase()] = match[2].trim();
  }
  return fields;
}

// Drops the leading status emoji so the text reads plainly: "🔵 Approved (locked)" → "Approved (locked)".
function plainStatus(statusText) {
  if (!statusText) return null;
  return statusText.replace(/^[^\p{L}\p{N}]+/u, "").trim() || statusText;
}

// Splits on commas and " | " that are not inside brackets.
function splitDependencyList(dependencyText) {
  const entries = [];
  let depth = 0;
  let current = "";
  for (const character of dependencyText) {
    if (character === "(") depth += 1;
    if (character === ")") depth = Math.max(0, depth - 1);
    if ((character === "," || character === "|") && depth === 0) {
      entries.push(current);
      current = "";
      continue;
    }
    current += character;
  }
  entries.push(current);
  return entries.map((entry) => entry.trim()).filter(Boolean);
}

function parseDependencyEntry(rawEntry, ownMilestoneId) {
  const bracketMatch = rawEntry.match(/^([^()]*?)\s*\((.*)\)\s*$/s);
  const reference = (bracketMatch ? bracketMatch[1] : rawEntry).replace(/[`*]/g, "").trim();
  const label = bracketMatch ? bracketMatch[2].trim() || null : null;

  if (/^(—|–|-|none|n\/a)?$/i.test(reference)) return { kind: "none" };
  if (/^T\d{3,}$/.test(reference)) return { kind: "task", reference, label };
  const objectiveMatch = reference.match(/^(M\d+)\/(O\d+)$/);
  if (objectiveMatch) return { kind: "objective", reference, label, milestoneId: objectiveMatch[1], objectiveId: objectiveMatch[2] };
  if (/^O\d+$/.test(reference)) {
    return { kind: "objective", reference: `${ownMilestoneId}/${reference}`, label, milestoneId: ownMilestoneId, objectiveId: reference };
  }
  if (/^M\d+$/.test(reference)) return { kind: "milestone", reference, label, milestoneId: reference };
  return { kind: "unknown", reference: rawEntry.trim(), label };
}

function touchesMigration(markdown) {
  const touchesLine = markdown.split("\n").find((line) => /^\s*10\.\s+(\*\*)?Touches/.test(line));
  return Boolean(touchesLine && /migration/i.test(touchesLine));
}

// What the page draws the finished task as: a database for schema changes, a panel for UI tasks,
// a lens for research, and some other piece for the rest.
function taskKind({ schemaChange, markdown, title }) {
  if (schemaChange) return "schema";
  const uiTask = readHeaderFields(markdown, "UI task")?.["ui task"] ?? "";
  if (/^yes\b/i.test(uiTask)) return "ui";
  if (/^research\b/i.test(title ?? "")) return "research";
  return "piece";
}

// ---------------------------------------------------------------- plan reading

async function readTaskFile(directoryPath, fileName, context, warnings) {
  const match = fileName.match(TASK_FILE_PATTERN);
  if (!match) {
    warnings.push(`${context.relativeDirectory}/${fileName}: task file name does not end in .<STATUS>.md with a known status; skipped`);
    return null;
  }
  const [, taskId, slug, fileStatus] = match;
  const markdown = (await readTextOrNull(path.join(directoryPath, fileName))) ?? "";
  const title = readHeading(markdown);
  if (!title) warnings.push(`${taskId}: no "# ${taskId} — <title>" line; the slug is used as the title`);

  const header = readHeaderFields(markdown, "Depends on");
  if (!header) warnings.push(`${taskId}: no "**Depends on:**" header line; treated as no dependencies`);
  const dependsOnRaw = header?.["depends on"] ?? "—";

  const dependsOn = [];
  for (const rawEntry of splitDependencyList(dependsOnRaw)) {
    const entry = parseDependencyEntry(rawEntry, context.milestoneId);
    if (entry.kind === "none") continue;
    if (entry.kind === "unknown") {
      warnings.push(`${taskId}: could not read the dependency "${entry.reference}"; ignored`);
      continue;
    }
    dependsOn.push(entry);
  }

  const schemaChange = touchesMigration(markdown);
  // "**Verify:** yes" gives the task a verifier of its own when it is built (AGENTS.md § 3); missing → null.
  const verifyText = header?.verify ?? readHeaderFields(markdown, "Verify")?.verify ?? "";
  const verify = /^yes\b/i.test(verifyText) ? true : /^no\b/i.test(verifyText) ? false : null;
  return {
    id: taskId,
    slug,
    title: title ?? slug.replace(/-/g, " "),
    file: `${context.relativeDirectory}/${fileName}`,
    milestone: context.milestoneId,
    objective: context.objectiveId,
    fileStatus,
    status: fileStatus,
    schemaChange,
    verify,
    // The QA agent's findings to fix go into the task file as "## QA findings (round n)".
    qaFindings: /^##\s+QA findings\b/m.test(markdown),
    kind: taskKind({ schemaChange, markdown, title }),
    dependsOnRaw,
    dependsOn,
    inFlight: null,
  };
}

async function readTasksInDirectory(directoryPath, context, warnings) {
  const tasks = [];
  const entries = await listDirectory(directoryPath);
  for (const entry of entries.filter((candidate) => candidate.isFile()).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!TASK_LIKE_FILE_PATTERN.test(entry.name)) continue;
    const task = await readTaskFile(directoryPath, entry.name, context, warnings);
    if (task) tasks.push(task);
  }
  return tasks;
}

async function readMilestone(planDirectory, directoryName, warnings) {
  const milestoneId = directoryName.match(/^(M\d+)/)[1];
  const milestoneDirectory = path.join(planDirectory, directoryName);
  const markdown = await readTextOrNull(path.join(milestoneDirectory, "MILESTONE.md"));
  if (markdown === null) warnings.push(`${directoryName}: no MILESTONE.md`);
  const fields = (markdown && readHeaderFields(markdown, "Status")) ?? {};

  const objectives = [];
  const tasks = [];
  const relativeMilestoneDirectory = `docs/plan/${directoryName}`;
  const entries = (await listDirectory(milestoneDirectory)).sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (!entry.isDirectory() || !/^O\d+/.test(entry.name)) continue;
    const objectiveId = entry.name.match(/^(O\d+)/)[1];
    const objectiveDirectory = path.join(milestoneDirectory, entry.name);
    const objectiveMarkdown = await readTextOrNull(path.join(objectiveDirectory, "OBJECTIVE.md"));
    if (objectiveMarkdown === null) warnings.push(`${directoryName}/${entry.name}: no OBJECTIVE.md`);
    const objectiveFields = (objectiveMarkdown && readHeaderFields(objectiveMarkdown, "Status")) ?? {};
    const objectiveTasks = await readTasksInDirectory(
      objectiveDirectory,
      { milestoneId, objectiveId, relativeDirectory: `${relativeMilestoneDirectory}/${entry.name}` },
      warnings,
    );
    objectives.push({
      id: objectiveId,
      key: `${milestoneId}/${objectiveId}`,
      title: (objectiveMarkdown && readHeading(objectiveMarkdown)) ?? entry.name,
      status: plainStatus(objectiveFields.status),
      dependsOn: objectiveFields["depends on"] ?? null,
      taskIds: objectiveTasks.map((task) => task.id),
    });
    tasks.push(...objectiveTasks);
  }

  // Light mode keeps task files directly in the milestone folder.
  tasks.push(
    ...(await readTasksInDirectory(milestoneDirectory, { milestoneId, objectiveId: null, relativeDirectory: relativeMilestoneDirectory }, warnings)),
  );

  const declaredMode = fields.mode?.split(/\s/)[0]?.toLowerCase();
  return {
    id: milestoneId,
    directory: relativeMilestoneDirectory,
    title: (markdown && readHeading(markdown)) ?? directoryName,
    status: plainStatus(fields.status),
    mode: declaredMode === "full" || declaredMode === "light" ? declaredMode : objectives.length ? "full" : "light",
    dependsOn: fields["depends on"] ?? null,
    objectives,
    tasks,
  };
}

async function readPlan(root, warnings) {
  const planDirectory = path.join(root, "docs", "plan");
  const planMarkdown = await readTextOrNull(path.join(planDirectory, "PLAN.md"));
  if (planMarkdown === null) warnings.push("docs/plan/PLAN.md not found");
  const planFields = (planMarkdown && readHeaderFields(planMarkdown, "Status")) ?? {};

  const milestones = [];
  const entries = (await listDirectory(planDirectory)).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^M\d+/.test(entry.name)) continue;
    try {
      milestones.push(await readMilestone(planDirectory, entry.name, warnings));
    } catch (error) {
      warnings.push(`${entry.name}: could not be read (${error.message}); skipped`);
    }
  }

  return {
    plan: planMarkdown === null ? null : {
      title: readHeading(planMarkdown)?.replace(/^Plan:\s*/i, "") ?? "Plan",
      status: plainStatus(planFields.status),
      defaultMode: planFields["default mode"] ?? null,
    },
    milestones,
  };
}

// The Markdown the overview page draws: each file's text, or null when it doesn't exist yet.
async function readOverviewDocs(root) {
  const warnings = [];
  const files = {};
  for (const relativePath of OVERVIEW_DOCS) {
    files[relativePath] = await readTextOrNull(path.join(root, relativePath));
  }
  const planDirectory = path.join(root, "docs", "plan");
  const entries = (await listDirectory(planDirectory)).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^M\d+/.test(entry.name)) continue;
    const relativePath = `docs/plan/${entry.name}/MILESTONE.md`;
    files[relativePath] = await readTextOrNull(path.join(root, relativePath));
    if (files[relativePath] === null) warnings.push(`${entry.name}: no MILESTONE.md`);
  }
  return { generatedAt: new Date().toISOString(), root, files, warnings };
}

// ---------------------------------------------------------------- git

function parseWorktreeList(porcelain) {
  return porcelain
    .split(/\n\s*\n/)
    .map((block) => {
      const worktree = {};
      for (const line of block.split("\n")) {
        const [key, ...rest] = line.split(" ");
        if (key) worktree[key] = rest.join(" ") || true;
      }
      return worktree;
    })
    .filter((worktree) => typeof worktree.worktree === "string");
}

async function findTaskFileInCopy(directoryPath, taskId, depth = 0) {
  if (depth > 4) return null;
  const entries = await listDirectory(directoryPath);
  for (const entry of entries) {
    if (entry.isFile() && entry.name.startsWith(`${taskId}_`) && entry.name.endsWith(".md")) {
      return path.join(directoryPath, entry.name);
    }
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const found = await findTaskFileInCopy(path.join(directoryPath, entry.name), taskId, depth + 1);
    if (found) return found;
  }
  return null;
}

async function readTasksInFlight(root, warnings) {
  let porcelain;
  try {
    porcelain = await runGit(root, ["worktree", "list", "--porcelain"]);
  } catch (error) {
    warnings.push(`git worktree list failed: ${error.message.split("\n")[0]}`);
    return [];
  }

  const inFlight = [];
  for (const worktree of parseWorktreeList(porcelain)) {
    const branchMatch = typeof worktree.branch === "string" && worktree.branch.match(/^refs\/heads\/task\/(T\d+)$/);
    if (!branchMatch) continue;
    const taskId = branchMatch[1];
    const branch = `task/${taskId}`;

    if (!(await pathExists(worktree.worktree))) {
      warnings.push(`${branch}: its worktree ${worktree.worktree} is missing (git worktree prune clears it)`);
      continue;
    }
    const taskFile = await findTaskFileInCopy(path.join(worktree.worktree, "docs", "plan"), taskId);
    const statusMatch = taskFile && path.basename(taskFile).match(TASK_FILE_PATTERN);
    if (!statusMatch) {
      warnings.push(`${branch}: no task file docs/plan/**/${taskId}_*.<STATUS>.md in its copy ${worktree.worktree}`);
      continue;
    }
    const copyStatus = statusMatch[3];
    inFlight.push({
      taskId,
      branch,
      worktreePath: worktree.worktree,
      copyStatus,
      role: ROLE_BY_COPY_STATUS[copyStatus],
    });
  }
  return inFlight;
}

// Agents at work in the shared checkout, where tasks have no copy of their own. A file left behind by
// a run that stopped is ignored once it is stale.
async function readSharedAgents(root, warnings) {
  const filePath = path.join(root, SHARED_AGENTS_FILE);
  const text = await readTextOrNull(filePath);
  if (text === null) return [];
  let info;
  try {
    info = await stat(filePath);
  } catch {
    return [];
  }
  if (Date.now() - info.mtimeMs > SHARED_AGENTS_STALE_MS) return [];
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    warnings.push(`${SHARED_AGENTS_FILE}: not valid JSON (${error.message})`);
    return [];
  }
  const agents = Array.isArray(parsed?.agents) ? parsed.agents : [];
  const inFlight = [];
  for (const agent of agents) {
    const taskId = typeof agent?.task === "string" ? agent.task : null;
    if (!taskId || !/^T\d{3,}$/.test(taskId) || !SHARED_AGENT_ROLES.includes(agent.role)) {
      warnings.push(`${SHARED_AGENTS_FILE}: skipped an entry without a task ID and a role (${SHARED_AGENT_ROLES.join(", ")})`);
      continue;
    }
    inFlight.push({ taskId, branch: "shared checkout", worktreePath: null, copyStatus: null, role: agent.role });
  }
  return inFlight;
}

async function readGitSummary(root, warnings) {
  const summary = { branch: null, commits: [] };
  try {
    summary.branch = (await runGit(root, ["rev-parse", "--abbrev-ref", "HEAD"])).trim();
  } catch (error) {
    warnings.push(`git branch unknown: ${error.message.split("\n")[0]}`);
  }
  try {
    const log = await runGit(root, ["log", "--format=%h%x09%s", "-15"]);
    summary.commits = log
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [hash, ...subject] = line.split("\t");
        return { hash, subject: subject.join("\t") };
      });
  } catch (error) {
    warnings.push(`git log failed: ${error.message.split("\n")[0]}`);
  }
  return summary;
}

// ---------------------------------------------------------------- graph

function resolveDependencyTargets(entry, lookup) {
  if (entry.kind === "task") return lookup.tasksById.has(entry.reference) ? [entry.reference] : [];
  if (entry.kind === "objective") return lookup.taskIdsByObjective.get(entry.reference) ?? [];
  if (entry.kind === "milestone") return lookup.taskIdsByMilestone.get(entry.milestoneId) ?? [];
  return [];
}

function buildMilestoneGraph(milestone, lookup, warnings) {
  const ownTaskIds = new Set(milestone.tasks.map((task) => task.id));
  const edgesByKey = new Map();
  const internalDependencies = new Map(milestone.tasks.map((task) => [task.id, new Set()]));

  // Resolve every dependency entry into edges inside this milestone, or external references.
  for (const task of milestone.tasks) {
    task.externalDependencies = [];
    for (const entry of task.dependsOn) {
      const targets = resolveDependencyTargets(entry, lookup).filter((targetId) => targetId !== task.id);
      entry.resolved = targets;
      if (targets.length === 0) {
        warnings.push(`${task.id}: depends on ${entry.reference}, which has no tasks in the plan; ignored`);
        continue;
      }
      for (const targetId of targets) {
        if (!ownTaskIds.has(targetId)) {
          task.externalDependencies.push({ taskId: targetId, via: entry.reference, label: entry.label });
          continue;
        }
        internalDependencies.get(task.id).add(targetId);
        const edgeKey = `${targetId}>${task.id}`;
        const existing = edgesByKey.get(edgeKey);
        const via = entry.kind === "task" ? null : entry.reference;
        if (existing) {
          if (entry.label && !existing.label) existing.label = entry.label;
          if (!via) existing.via = null;
        } else {
          edgesByKey.set(edgeKey, { from: targetId, to: task.id, label: entry.label, via, redundant: false });
        }
      }
    }
  }

  // Waves: longest-path layering. A cycle is reported and its closing edge ignored.
  const waveByTask = new Map();
  const visiting = new Set();
  const predecessorOnLongestPath = new Map();
  function waveOf(taskId) {
    if (waveByTask.has(taskId)) return waveByTask.get(taskId);
    if (visiting.has(taskId)) return null;
    visiting.add(taskId);
    let wave = 1;
    for (const dependencyId of internalDependencies.get(taskId)) {
      const dependencyWave = waveOf(dependencyId);
      if (dependencyWave === null) {
        warnings.push(`${milestone.id}: dependency cycle through ${dependencyId} and ${taskId}; that edge is ignored for waves`);
        continue;
      }
      if (dependencyWave + 1 > wave) {
        wave = dependencyWave + 1;
        predecessorOnLongestPath.set(taskId, dependencyId);
      }
    }
    visiting.delete(taskId);
    waveByTask.set(taskId, wave);
    return wave;
  }
  for (const task of milestone.tasks) task.wave = waveOf(task.id);

  const waves = [];
  for (const task of milestone.tasks) {
    while (waves.length < task.wave) waves.push([]);
    waves[task.wave - 1].push(task.id);
  }

  // An edge is redundant when the target also reaches the source through another dependency.
  const ancestorsCache = new Map();
  function ancestorsOf(taskId, trail = new Set()) {
    if (ancestorsCache.has(taskId)) return ancestorsCache.get(taskId);
    if (trail.has(taskId)) return new Set();
    trail.add(taskId);
    const ancestors = new Set();
    for (const dependencyId of internalDependencies.get(taskId)) {
      ancestors.add(dependencyId);
      for (const ancestorId of ancestorsOf(dependencyId, trail)) ancestors.add(ancestorId);
    }
    trail.delete(taskId);
    ancestorsCache.set(taskId, ancestors);
    return ancestors;
  }
  for (const edge of edgesByKey.values()) {
    const otherDependencies = [...internalDependencies.get(edge.to)].filter((dependencyId) => dependencyId !== edge.from);
    edge.redundant = otherDependencies.some((dependencyId) => ancestorsOf(dependencyId).has(edge.from));
  }

  // Longest chain: walk back from the task in the last wave.
  const chain = [];
  const chainEnd = milestone.tasks.reduce((best, task) => (!best || task.wave > best.wave ? task : best), null);
  for (let cursor = chainEnd?.id; cursor; cursor = predecessorOnLongestPath.get(cursor)) chain.unshift(cursor);

  const widestWaveIndex = waves.reduce((bestIndex, wave, index) => (wave.length > waves[bestIndex].length ? index : bestIndex), 0);
  return {
    edges: [...edgesByKey.values()],
    waves,
    widestWave: waves.length
      ? {
          wave: widestWaveIndex + 1,
          size: waves[widestWaveIndex].length,
          tasks: waves[widestWaveIndex],
          wavesOfThisSize: waves.flatMap((wave, index) => (wave.length === waves[widestWaveIndex].length ? [index + 1] : [])),
        }
      : null,
    longestChain: { length: chain.length, tasks: chain },
  };
}

// ---------------------------------------------------------------- state

// ---------------------------------------------------------------- the QA agent

// A QA folder that hasn't changed for this long, without its QA.md, is a run that stopped: not shown.
const QA_STALE_MS = 3 * 60 * 60 * 1000;

// The fix-in-the-run findings in QA.md: the finding IDs (Q01…) on lines that say "fix in the run".
function countFixInRunFindings(report) {
  const ids = new Set();
  for (const line of report.split("\n")) {
    if (!/fix[ -]in[ -](the[ -])?run/i.test(line)) continue;
    for (const match of line.matchAll(/\bQ\d{2,}\b/g)) ids.add(match[0]);
  }
  return ids.size;
}

// The QA agent works on a milestone in .evidence/<run ID>/<milestone>/qa/: the folder fills with its
// scripts and evidence while it walks the milestone's QA flows, and QA.md is the last thing it writes.
// The newest such folder of a milestone says whether it is working now or done.
async function readQaRun(root, milestoneId) {
  const evidenceDirectory = path.join(root, ".evidence");
  let latest = null;
  for (const run of await listDirectory(evidenceDirectory)) {
    if (!run.isDirectory()) continue;
    const qaDirectory = path.join(evidenceDirectory, run.name, milestoneId, "qa");
    let info;
    try {
      info = await stat(qaDirectory);
    } catch {
      continue;
    }
    if (!info.isDirectory()) continue;
    if (!latest || info.mtimeMs > latest.mtimeMs) latest = { directory: qaDirectory, mtimeMs: info.mtimeMs, runId: run.name };
  }
  if (!latest) return null;
  const report = await readTextOrNull(path.join(latest.directory, "QA.md"));
  if (report !== null) return { state: "done", runId: latest.runId, findings: countFixInRunFindings(report) };
  if (Date.now() - latest.mtimeMs > QA_STALE_MS) return null;
  return { state: "working", runId: latest.runId };
}

async function listAssets() {
  const entries = await listDirectory(ASSETS_DIR);
  return entries
    .filter((entry) => entry.isFile() && path.extname(entry.name).toLowerCase() in ASSET_TYPES)
    .map((entry) => entry.name);
}

// Tasks in their own copies, plus the agents the shared checkout reports; a task's own copy wins.
async function readAllInFlight(root, warnings) {
  const [copies, shared] = await Promise.all([readTasksInFlight(root, warnings), readSharedAgents(root, warnings)]);
  const taken = new Set(copies.map((copy) => copy.taskId));
  return [...copies, ...shared.filter((agent) => !taken.has(agent.taskId))];
}

// `example` serves the plan shipped in example/: git is not asked, because that folder sits inside
// whatever repository the tool was installed in.
export async function buildState(root, { example = false } = {}) {
  const warnings = [];
  const { plan, milestones } = await readPlan(root, warnings);
  const [gitSummary, inFlight, assets] = await Promise.all([
    example ? { branch: null, commits: [] } : readGitSummary(root, warnings),
    example ? [] : readAllInFlight(root, warnings),
    listAssets(),
  ]);

  const lookup = { tasksById: new Map(), taskIdsByObjective: new Map(), taskIdsByMilestone: new Map() };
  for (const milestone of milestones) {
    lookup.taskIdsByMilestone.set(milestone.id, milestone.tasks.map((task) => task.id));
    for (const objective of milestone.objectives) lookup.taskIdsByObjective.set(objective.key, objective.taskIds);
    for (const task of milestone.tasks) {
      if (lookup.tasksById.has(task.id)) warnings.push(`${task.id}: more than one task file has this ID; the first one is used`);
      else lookup.tasksById.set(task.id, task);
    }
  }

  // A task's real status lives in its own copy while it is in flight.
  for (const copy of inFlight) {
    const task = lookup.tasksById.get(copy.taskId);
    if (!task) {
      warnings.push(`${copy.branch}: ${copy.taskId} is not a task in docs/plan of the main checkout`);
      continue;
    }
    copy.milestone = task.milestone;
    if (copy.copyStatus) task.status = copy.copyStatus;
    task.inFlight = { branch: copy.branch, worktreePath: copy.worktreePath, role: copy.role };
  }

  const qaRuns = example ? [] : await Promise.all(milestones.map((milestone) => readQaRun(root, milestone.id)));
  milestones.forEach((milestone, index) => {
    milestone.qa = qaRuns[index] ?? null;
  });

  for (const milestone of milestones) {
    Object.assign(milestone, buildMilestoneGraph(milestone, lookup, warnings));
    milestone.counts = Object.fromEntries(TASK_STATUSES.map((status) => [status, 0]));
    for (const task of milestone.tasks) milestone.counts[task.status] += 1;
  }

  return {
    generatedAt: new Date().toISOString(),
    root,
    example,
    plan,
    milestones,
    inFlight: inFlight.filter((copy) => copy.milestone),
    git: gitSummary,
    assets,
    warnings,
  };
}

// ---------------------------------------------------------------- http

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  response.end(JSON.stringify(body, null, 2));
}

function createRequestHandler(root, stateOptions) {
  return async function handleRequest(request, response) {
    const { pathname } = new URL(request.url, "http://127.0.0.1");
    try {
      if (request.method !== "GET" && request.method !== "HEAD") {
        response.writeHead(405, { allow: "GET, HEAD" });
        response.end();
        return;
      }
      if (pathname === "/state.json") {
        sendJson(response, 200, await buildState(root, stateOptions));
        return;
      }
      if (pathname === "/docs.json") {
        sendJson(response, 200, await readOverviewDocs(root));
        return;
      }
      if (pathname in STATIC_FILES) {
        const [fileName, contentType] = STATIC_FILES[pathname];
        const body = await readFile(path.join(TOOL_DIR, fileName));
        response.writeHead(200, { "content-type": contentType, "cache-control": "no-store" });
        response.end(request.method === "HEAD" ? undefined : body);
        return;
      }
      const assetMatch = pathname.match(/^\/assets\/([\w.-]+)$/);
      const assetType = assetMatch && ASSET_TYPES[path.extname(assetMatch[1]).toLowerCase()];
      if (assetType && (await pathExists(path.join(ASSETS_DIR, assetMatch[1])))) {
        const body = await readFile(path.join(ASSETS_DIR, assetMatch[1]));
        response.writeHead(200, { "content-type": assetType, "cache-control": "no-store" });
        response.end(request.method === "HEAD" ? undefined : body);
        return;
      }
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      response.end("Not found");
    } catch (error) {
      console.error(`plan-view: ${pathname} failed:`, error);
      sendJson(response, 500, { error: error.message });
    }
  };
}

// Tries the requested port, then the next ones, on 127.0.0.1 only.
function listenOnFreePort(server, firstPort, attempts = 30) {
  return new Promise((resolve, reject) => {
    let port = firstPort;
    function handleListenError(error) {
      if (error.code === "EADDRINUSE" && port < firstPort + attempts && port < 65535) {
        port += 1;
        tryListen();
      } else reject(error);
    }
    function tryListen() {
      server.once("error", handleListenError);
      server.listen(port, "127.0.0.1", () => {
        server.off("error", handleListenError);
        resolve(port);
      });
    }
    tryListen();
  });
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const root = options.example ? path.join(TOOL_DIR, "example") : await resolveRepositoryRoot(options.root);
  if (!(await pathExists(root))) {
    console.error(`plan-view: root ${root} does not exist`);
    process.exit(2);
  }

  const server = http.createServer(createRequestHandler(root, { example: options.example }));
  const port = await listenOnFreePort(server, options.port);
  console.log(`plan-view: http://127.0.0.1:${port}/  (root: ${root}, pid ${process.pid})`);
  console.log(`plan-view: plan overview at http://127.0.0.1:${port}/overview`);
  console.log(`plan-view: the world at http://127.0.0.1:${port}/world`);

  function shutDown() {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 500).unref();
  }
  process.on("SIGINT", shutDown);
  process.on("SIGTERM", shutDown);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error("plan-view:", error);
    process.exit(1);
  });
}
