// Loxper world: the plan → the map. Pure: no DOM, no network; deterministic for the same input. Never throws on
// missing parts: a project without a plan is an empty field with the Gate and Sveta.

import { thingSize, monumentFor, monumentOrder, MONUMENTS, MONUMENT_SCALE, BIOME_NAMES, hashString } from "./world-art.js";

export const TILE = 16;
export const LOT = 48;
const PATH = 16;
const CELL = LOT + PATH;
const MARGIN = 32;

// The robot that does each role's work (the role words are the server's and /autopilot's).
export const ROBOT_BY_ROLE = { orchestrator: "mira", implementer: "bram", verifier: "toma", reworker: "mendel", qa: "nixie" };
export const WORKER_ROLES = ["implementer", "verifier", "reworker"];

// What a task shows: the server has no "being built"; a task in flight whose file still says TODO is being built.
export function displayStatus(task) {
  if (!task) return "TODO";
  return task.inFlight && task.status === "TODO" ? "BUILDING" : task.status ?? "TODO";
}

const firstWord = (text) => String(text ?? "").trim().split(/[\s(]/)[0].toLowerCase();

export function milestoneStage(milestone) {
  const word = firstWord(milestone?.status);
  if (word === "done") return "done";
  if (word === "verified") return "verified";
  if (word === "approved") return "approved";
  return "draft";
}

const CREW_NAME = { bram: "Rade", toma: "Toma", mendel: "Spasa", nixie: "Vida", mira: "Sveta" };

// taskId → "Rade" | "Rade 2": numbers (plain, not Roman) only when two or more of a kind work at once, in task-ID order.
export function crewNames(inFlight = []) {
  const byRobot = new Map();
  for (const entry of inFlight ?? []) {
    const robot = ROBOT_BY_ROLE[entry?.role];
    if (!robot || !entry.taskId) continue;
    if (!byRobot.has(robot)) byRobot.set(robot, new Set());
    byRobot.get(robot).add(entry.taskId);
  }
  const names = new Map();
  for (const [robot, tasks] of byRobot) {
    const sorted = [...tasks].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    sorted.forEach((taskId, index) => names.set(taskId, sorted.length > 1 ? `${CREW_NAME[robot]} ${index + 1}` : CREW_NAME[robot]));
  }
  return names;
}

// ---------------------------------------------------------------- what waits for the owner

const plain = (text) => String(text ?? "").replace(/\*\*|__|`/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\s+/g, " ").trim();
const planStatusWord = (state) => firstWord(state?.plan?.status);

export function waitingForYou(state, docsModel) {
  const out = [];
  const plan = state?.plan;
  if (plan && planStatusWord(state) !== "approved") {
    out.push({ id: "plan", kind: "approve", who: "mira", ref: "docs/plan/PLAN.md", text: `The plan is ${plan.status ? plain(plan.status).toLowerCase() : "not approved yet"}: read it and approve it.`, command: "/plan-project" });
  }
  const prerequisites = docsModel?.prerequisites;
  if (prerequisites) {
    const startNow = new Set((prerequisites.startNow ?? []).filter((item) => !item.provided).map((item) => item.id));
    const open = (prerequisites.items ?? []).filter((item) => !item.provided);
    open.sort((a, b) => (startNow.has(b.id) ? 1 : 0) - (startNow.has(a.id) ? 1 : 0));
    for (const item of open) {
      out.push({
        id: `prerequisite:${item.id}`,
        kind: "prerequisite",
        who: "checkpoint",
        ref: item.id,
        text: `${item.id} ${plain(item.name)}${item.neededBy ? `, needed by ${plain(item.neededBy)}` : ""}${startNow.has(item.id) ? " (start now)" : ""}.`,
        command: "/plan-project",
      });
    }
  }
  for (const milestone of state?.milestones ?? []) {
    if (milestone.tasks?.length && milestoneStage(milestone) === "draft" && planStatusWord(state) === "approved") {
      out.push({ id: `approve:${milestone.id}`, kind: "approve", who: `yardsign:${milestone.id}`, ref: milestone.id, text: `${milestone.id} ${plain(milestone.title)} has tasks and waits for your approval.`, command: `/plan-milestone ${milestone.id}` });
    }
    for (const task of milestone.tasks ?? []) {
      if (task.status !== "BLOCKED") continue;
      out.push({ id: `blocked:${task.id}`, kind: "blocked", who: `lot:${task.id}`, ref: task.id, text: `${task.id} is blocked: ${plain(task.title)}.`, command: `Explain why ${task.id} is blocked and what I need to do` });
    }
    const tasks = milestone.tasks ?? [];
    if (tasks.length && tasks.every((task) => task.status === "QA" || task.status === "DONE") && tasks.some((task) => task.status === "QA")) {
      const count = tasks.filter((task) => task.status === "QA").length;
      out.push({ id: `tour:${milestone.id}`, kind: "tour", who: "nixie", ref: milestone.id, text: `${milestone.id} is built and checked: ${count} task${count === 1 ? "" : "s"} wait for your tour.`, command: `/qa ${milestone.id}` });
    }
  }
  return out;
}

// The one next command, in the workflow's order (the same stages as /plan-status).
export function nextCommand(state, docsModel) {
  const plan = state?.plan;
  if (!plan) return { command: "/plan-project", why: "There is no plan yet. Tell the planner what you want to build, in your own words." };
  if (planStatusWord(state) !== "approved") return { command: "/plan-project", why: `The plan is ${plain(plan.status ?? "a draft").toLowerCase()}. The planner picks up where it stopped and asks for your approval.` };
  const blocked = (state.milestones ?? []).flatMap((m) => m.tasks ?? []).find((task) => task.status === "BLOCKED");
  if (blocked) return { command: "/plan-status", why: `${blocked.id} is blocked and only you can clear it. /plan-status names what it needs.` };
  const prerequisites = docsModel?.prerequisites;
  if (prerequisites && prerequisites.total > prerequisites.provided) {
    const open = prerequisites.total - prerequisites.provided;
    return { command: "/plan-project", why: `${open} prerequisite${open === 1 ? " is" : "s are"} still open. The Prepare step collects ${open === 1 ? "it" : "them"} before any building starts.` };
  }
  for (const milestone of state.milestones ?? []) {
    const stage = milestoneStage(milestone);
    if (stage === "done") continue;
    const tasks = milestone.tasks ?? [];
    if (!tasks.length || stage === "draft") return { command: `/plan-milestone ${milestone.id}`, why: `${milestone.id} ${plain(milestone.title)} has no approved tasks yet.` };
    if (tasks.some((task) => ["TODO", "REVIEW", "REWORK"].includes(task.status))) return { command: `/autopilot ${milestone.id}`, why: `${milestone.id} has tasks to build or check. Autopilot runs them, every ready task at once.` };
    if (tasks.some((task) => task.status === "QA")) return { command: `/qa ${milestone.id}`, why: `${milestone.id} is built and checked. Your tour is the last step.` };
  }
  return { command: "/plan-status", why: "Every milestone is done. /plan-status shows the whole project." };
}

// ---------------------------------------------------------------- the layout

function pickBiome(state, docsModel, override) {
  if (override && BIOME_NAMES.includes(override)) return override;
  if (state?.example) return "neon";
  const title = state?.plan?.title ?? docsModel?.project ?? "Your project";
  return BIOME_NAMES[hashString(title) % BIOME_NAMES.length];
}

function lanesOf(milestone) {
  const tasks = milestone.tasks ?? [];
  const lanes = [];
  if (milestone.mode === "full" && milestone.objectives?.length) {
    for (const objective of milestone.objectives) {
      const ids = new Set(objective.taskIds ?? []);
      lanes.push({ id: objective.id, key: objective.key ?? `${milestone.id}/${objective.id}`, title: objective.title ?? objective.id, tasks: tasks.filter((task) => ids.has(task.id) || task.objective === objective.id) });
    }
    const placed = new Set(lanes.flatMap((lane) => lane.tasks.map((task) => task.id)));
    const loose = tasks.filter((task) => !placed.has(task.id));
    if (loose.length) lanes.push({ id: null, key: `${milestone.id}/-`, title: "No objective", tasks: loose });
  } else lanes.push({ id: null, key: `${milestone.id}/-`, title: milestone.title ?? milestone.id, tasks });
  return lanes.filter((lane) => lane.tasks.length || milestone.mode === "full");
}

const byWaveThenId = (a, b) => (a.wave ?? 1) - (b.wave ?? 1) || String(a.id).localeCompare(String(b.id), "en", { numeric: true });

function layoutYard(milestone, x, y) {
  const tasks = milestone.tasks ?? [];
  const yard = { milestoneId: milestone.id, title: milestone.title ?? milestone.id, status: milestone.status ?? null, stage: milestoneStage(milestone), mode: milestone.mode ?? "full", rect: null, sign: { x: x + 8, y: y + 2 }, lanes: [], lots: [] };
  if (!tasks.length) {
    yard.rect = { x, y, w: 192, h: 144 };
    yard.staked = true;
    return yard;
  }
  const waves = Math.max(1, ...tasks.map((task) => task.wave ?? 1));
  let rowTop = y + 64;
  for (const lane of lanesOf(milestone)) {
    const perWave = new Map();
    for (const task of [...lane.tasks].sort(byWaveThenId)) {
      const wave = task.wave ?? 1;
      if (!perWave.has(wave)) perWave.set(wave, []);
      perWave.get(wave).push(task);
    }
    const rows = Math.max(1, ...[...perWave.values()].map((list) => list.length));
    const laneTop = rowTop;
    for (const [wave, list] of perWave) list.forEach((task, row) => {
      yard.lots.push({ taskId: task.id, x: x + 48 + (wave - 1) * CELL, y: laneTop + row * CELL, wave, lane: lane.id, laneKey: lane.key, row });
    });
    yard.lanes.push({ id: lane.id, key: lane.key, title: lane.title, y: laneTop - 8, h: rows * CELL, rows, taskIds: lane.tasks.map((task) => task.id) });
    rowTop += rows * CELL;
  }
  yard.rect = { x, y, w: 48 + waves * CELL + 8, h: rowTop - y + 8 };
  yard.waves = waves;
  return yard;
}

function buildMonument(milestones, taskCount, override) {
  const kind = monumentFor(taskCount, override);
  const total = monumentOrder(kind).length;
  const withBands = milestones.length ? milestones : [];
  const bands = withBands.map((milestone, index) => {
    const from = Math.floor((index * total) / withBands.length);
    const to = Math.floor(((index + 1) * total) / withBands.length);
    const tasks = [...(milestone.tasks ?? [])].sort(byWaveThenId);
    const segments = tasks.map((task, k) => ({ taskId: task.id, from: from + Math.floor((k * (to - from)) / tasks.length), to: from + Math.floor(((k + 1) * (to - from)) / tasks.length) }));
    return { milestoneId: milestone.id, from, to, segments };
  });
  return { kind, total, bands, w: MONUMENTS[kind].w * MONUMENT_SCALE, h: MONUMENTS[kind].h * MONUMENT_SCALE };
}

function thing(kind, x, y, extra = {}) {
  const size = thingSize(kind);
  return { id: extra.id ?? kind, kind, x, y, w: extra.w ?? size.w, h: extra.h ?? size.h, state: extra.state ?? null, title: extra.title ?? kind, ref: extra.ref ?? null, extra: extra.extra ?? {}, solids: extra.solids ?? size.solids };
}

export function buildWorld(state, docsModel, { seed = null, biome = null, build = null } = {}) {
  const plan = state?.plan ?? null;
  const milestones = Array.isArray(state?.milestones) ? state.milestones : [];
  const model = docsModel ?? {};
  const worldSeed = seed ?? hashString(plan?.title ?? model.project ?? "Your project");
  const biomeName = pickBiome(state, model, biome);
  const empty = !plan && !milestones.length;
  const things = [];
  const roads = [];

  // The Archive: the constitution and the foundation, as buildings (staked until written).
  const hasDocs = Boolean(plan || model.prd || model.tech || model.db || model.foundation);
  const archive = [
    ["charter", "Charter (PRD)", "docs/constitution/PRD.md", Boolean(model.prd)],
    ["works", "Works (Tech)", "docs/constitution/Tech.md", Boolean(model.tech?.stack?.length)],
    ["vault", "Vault (DB)", "docs/constitution/DB.md", Boolean(model.db?.tables?.length || model.db?.diagram)],
    ["cornerstone", "Cornerstone (foundation)", "docs/discovery/foundation.md", Boolean(model.foundation)],
  ];

  // The plaza: gate, Sveta's stand, and (once there is a plan) the plan table, the board, the checkpoint, the depot, the dock.
  const waiting = waitingForYou(state, model);
  const live = (state?.inFlight ?? []).length > 0 || milestones.some((m) => m.qa?.state === "working");
  const plaza = [thing("gate", 0, 0, { title: "The Gate" }), thing("stand", 0, 0, { title: "Sveta's stand", state: live ? "conducting" : "idle" })];
  if (!empty) {
    const prerequisites = model.prerequisites;
    plaza.push(thing("plantable", 0, 0, { title: "Plan table", ref: "docs/plan/PLAN.md", state: !plan ? "none" : planStatusWord(state) === "approved" ? "approved" : "draft" }));
    plaza.push(thing("board", 0, 0, { title: "Notice board", state: waiting.length }));
    plaza.push(thing("checkpoint", 0, 0, { title: "Checkpoint (prerequisites)", ref: "docs/plan/PREREQUISITES.md", state: !prerequisites ? "none" : prerequisites.total > prerequisites.provided ? "waiting" : "ticked", extra: prerequisites ? { count: { provided: prerequisites.provided, total: prerequisites.total } } : {} }));
    const pieces = model.foundation?.pieces?.length || model.tech?.stack?.length || 0;
    plaza.push(thing("depot", 0, 0, { title: "Depot (technology)", state: pieces, ref: "docs/constitution/Tech.md" }));
  }
  if (!empty) plaza.push(thing("dock", 0, 0, { title: "The dock" }));

  const gap = 32;
  const plazaWidth = plaza.reduce((sum, t) => sum + t.w, 0) + gap * (plaza.length - 1);
  const archiveWidth = 4 * 64 + 3 * 48;
  const archiveY = MARGIN;
  const plazaY = hasDocs ? archiveY + 64 + 40 : MARGIN + 48;

  // Yards in a row under the road, then the assembly pad with the big build.
  const roadY = plazaY + 64;
  const yardsY = roadY + 32 + 32;
  // Yards west → east; milestones with no tasks yet (small staked plots) stack in one column while they fit.
  const yards = [];
  let cursor = MARGIN;
  let column = null;
  for (const milestone of milestones) {
    const small = !(milestone.tasks ?? []).length;
    const tallest = Math.max(320, ...yards.map((y) => y.rect.h));
    if (small && column && column.small && column.bottom + 32 + 144 <= yardsY + tallest) {
      const yard = layoutYard(milestone, column.x, column.bottom + 32);
      yards.push(yard);
      column.bottom = yard.rect.y + yard.rect.h;
      continue;
    }
    if (column) cursor = column.x + column.w + 48;
    const yard = layoutYard(milestone, cursor, yardsY);
    yards.push(yard);
    column = { x: cursor, w: yard.rect.w, bottom: yard.rect.y + yard.rect.h, small };
  }
  if (column) cursor = column.x + column.w + 48;
  const taskCount = milestones.reduce((sum, m) => sum + (m.tasks?.length ?? 0), 0);
  let monument = null;
  let pad = null;
  if (milestones.length) {
    const built = buildMonument(milestones, taskCount, build);
    const padW = Math.ceil((built.w + 48) / TILE) * TILE;
    const padH = Math.ceil((built.h + 48) / TILE) * TILE;
    pad = thing("pad", cursor, yardsY, { title: "The big build", w: padW, h: padH, solids: [{ x: 8, y: 8, w: padW - 16, h: padH - 16 }], extra: { w: padW, h: padH } });
    monument = { kind: built.kind, x: cursor + Math.floor((padW - built.w) / 2), y: yardsY + Math.floor((padH - built.h) / 2), w: built.w, h: built.h, total: built.total, bands: built.bands };
    cursor += padW + 32;
  }

  const contentWidth = Math.max(cursor - 48 + MARGIN, plazaWidth + MARGIN * 2, archiveWidth + MARGIN * 2, 30 * TILE);
  const worldW = Math.ceil(Math.max(contentWidth, empty ? 40 * TILE : 0) / TILE) * TILE;

  // place the plaza centred over the first part of the world (the Gate on the west)
  let px = empty ? Math.floor((worldW - plazaWidth) / 2 / TILE) * TILE : MARGIN;
  for (const t of plaza) {
    t.x = px;
    t.y = plazaY + (48 - t.h);
    px += Math.ceil((t.w + gap) / TILE) * TILE;
  }
  if (hasDocs) {
    let ax = Math.max(MARGIN, Math.floor((Math.min(px, worldW) - archiveWidth) / 2 / TILE) * TILE);
    for (const [kind, title, ref, built] of archive) {
      things.push(thing(kind, ax, archiveY, { title, ref, state: built ? "built" : "staked" }));
      ax += 64 + 48;
    }
  }
  things.push(...plaza);

  // signs
  for (const yard of yards) {
    const m = milestones.find((x) => x.id === yard.milestoneId);
    const label = { draft: "DRAFT", approved: "APPROVED", verified: "VERIFIED", done: "DONE" }[yard.stage];
    things.push(thing("yardsign", yard.sign.x, yard.sign.y, { id: `yardsign:${yard.milestoneId}`, title: `${yard.milestoneId} ${m?.title ?? ""}`.trim(), ref: yard.milestoneId, state: yard.stage, extra: { id: yard.milestoneId, label } }));
    if (yard.mode === "full") for (const lane of yard.lanes) if (lane.id) things.push(thing("lanesign", yard.rect.x + 12, lane.y + 24, { id: `lanesign:${lane.key}`, title: `${lane.key} ${lane.title}`, ref: lane.key, extra: { id: lane.id } }));
  }
  if (pad) things.push(pad);

  const contentBottom = Math.max(plazaY + 64, ...yards.map((y) => y.rect.y + y.rect.h), pad ? pad.y + pad.h : 0);
  const worldH = Math.ceil(Math.max(contentBottom + MARGIN * 2, (empty ? 24 : 17) * TILE) / TILE) * TILE;
  const tilesW = worldW / TILE;
  const tilesH = worldH / TILE;

  // roads: the main road west → east, a lane down to each yard and up to each building of the plaza
  if (!empty) {
    roads.push({ x: 0, y: roadY, w: worldW, h: 32 });
    for (const yard of yards) if (yard.rect.y === yardsY) roads.push({ x: yard.sign.x + 16, y: roadY + 32, w: 16, h: yard.sign.y - roadY - 32 });
    if (pad) roads.push({ x: pad.x + Math.floor(pad.w / 2 / TILE) * TILE - 8, y: roadY + 32, w: 16, h: pad.y - roadY - 32 });
  } else {
    const gate = things.find((t) => t.kind === "gate");
    roads.push({ x: gate.x + 16, y: gate.y + 48, w: 16, h: 32 });
  }

  // solid tiles: the world's edge, the things' solid parts, the part in the middle of every lot
  const solid = new Uint8Array(tilesW * tilesH);
  const markRect = (x, y, w, h) => {
    for (let ty = Math.floor(y / TILE); ty < Math.ceil((y + h) / TILE); ty += 1)
      for (let tx = Math.floor(x / TILE); tx < Math.ceil((x + w) / TILE); tx += 1) {
        if (tx < 0 || ty < 0 || tx >= tilesW || ty >= tilesH) continue;
        const cx = tx * TILE + 8;
        const cy = ty * TILE + 8;
        if (cx >= x && cx < x + w && cy >= y && cy < y + h) solid[ty * tilesW + tx] = 1;
      }
  };
  for (let tx = 0; tx < tilesW; tx += 1) {
    solid[tx] = 1;
    solid[(tilesH - 1) * tilesW + tx] = 1;
  }
  for (let ty = 0; ty < tilesH; ty += 1) {
    solid[ty * tilesW] = 1;
    solid[ty * tilesW + tilesW - 1] = 1;
  }
  for (const t of things) for (const r of t.solids ?? []) markRect(t.x + r.x, t.y + r.y, r.w, r.h);
  for (const yard of yards) for (const lot of yard.lots) markRect(lot.x + 16, lot.y + 8, 16, 24);

  const gate = things.find((t) => t.kind === "gate");
  const stand = things.find((t) => t.kind === "stand");
  const dock = things.find((t) => t.kind === "dock");
  const spawn = { x: gate.x + 24, y: gate.y + 46 };
  const dockSpots = !dock ? { mira: { x: stand.x + 24, y: stand.y + 22 } } : {
    mira: { x: stand.x + 24, y: stand.y + 22 },
    bram: { x: dock.x + 12 + 0 * 18, y: dock.y + 24 },
    toma: { x: dock.x + 12 + 1 * 18, y: dock.y + 24 },
    nixie: { x: dock.x + 12 + 2 * 18, y: dock.y + 24 },
    mendel: { x: dock.x + 12 + 3 * 18, y: dock.y + 24 },
  };

  return {
    seed: worldSeed,
    biome: biomeName,
    empty,
    tilesW,
    tilesH,
    w: worldW,
    h: worldH,
    spawn,
    solid,
    things,
    yards,
    monument,
    dock: dockSpots,
    stand: { x: stand.x + 24, y: stand.y + 22 },
    roads,
    signature: worldSignature(state, model),
  };
}

// What decides the layout: when this changes between two polls, the map is rebuilt.
export function worldSignature(state, docsModel) {
  return JSON.stringify([
    Boolean(state?.plan),
    state?.plan?.status ?? null,
    (state?.milestones ?? []).map((m) => [m.id, m.title, m.status, m.mode, (m.objectives ?? []).map((o) => [o.id, o.title, (o.taskIds ?? []).join()]), (m.tasks ?? []).map((t) => [t.id, t.wave, t.objective, t.kind, t.title])]),
    Boolean(docsModel?.prd),
    Boolean(docsModel?.tech?.stack?.length),
    Boolean(docsModel?.db),
    Boolean(docsModel?.foundation),
    docsModel?.prerequisites ? [docsModel.prerequisites.provided, docsModel.prerequisites.total] : null,
    (docsModel?.foundation?.pieces?.length ?? 0) || (docsModel?.tech?.stack?.length ?? 0),
  ]);
}

// Where a robot stands to work on a lot (on the path to its left, facing it), and where a waiting verifier stands.
export function workSpot(lot) {
  return { x: lot.x - 8, y: lot.y + 34 };
}
export function waitSpot(lot) {
  return { x: lot.x + LOT + 8, y: lot.y + 34 };
}
export function lookSpot(lot) {
  return { x: lot.x + LOT - 4, y: lot.y + LOT + 10 };
}

export function findLot(world, taskId) {
  for (const yard of world?.yards ?? []) for (const lot of yard.lots) if (lot.taskId === taskId) return { yard, lot };
  return null;
}

export function findTask(state, taskId) {
  for (const milestone of state?.milestones ?? []) for (const task of milestone.tasks ?? []) if (task.id === taskId) return { milestone, task };
  return null;
}

// Done / total for a milestone, an objective's lane or the whole plan.
export function progressOf(tasks) {
  const list = tasks ?? [];
  const finished = list.filter((task) => task.status === "DONE" || task.status === "QA").length;
  return { done: finished, total: list.length };
}

// The big build's segments with the statuses of their tasks (for paintMonument).
export function monumentSegments(world, state, progress = new Map()) {
  if (!world?.monument) return [];
  const statuses = new Map();
  for (const milestone of state?.milestones ?? []) for (const task of milestone.tasks ?? []) statuses.set(task.id, displayStatus(task));
  const out = [];
  for (const band of world.monument.bands) for (const segment of band.segments) out.push({ from: segment.from, to: segment.to, status: statuses.get(segment.taskId) ?? "TODO", progress: progress.get(segment.taskId) ?? 0.4 });
  return out;
}
