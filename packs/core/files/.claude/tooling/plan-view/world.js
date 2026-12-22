// Loxper world: the plan as a top-down 8-bit world the owner walks through. Same server and data as the 3D page
// (/state.json, /docs.json), read-only. Boot, input, camera, actors, talk, the views and the panel live here; the
// painting is world-art.js, the layout world-model.js, the Demo world-sim.js, the lines world-voice.js.

import { buildOverviewModel } from "./overview-model.js";
import * as art from "./world-art.js";
import { buildWorld, waitingForYou, nextCommand, crewNames, displayStatus, findLot, findTask, progressOf, monumentSegments, workSpot, lookSpot, TILE, ROBOT_BY_ROLE, WORKER_ROLES } from "./world-model.js";
import { createSim } from "./world-sim.js";
import { conversation, line, summonLine, CREW, callLine } from "./world-voice.js";

const { VIEW } = art;
const POLL_STATE_MS = 3000;
const POLL_DOCS_MS = 6000;
const STORAGE_KEY = "loxper.world.player";
const TALK = { seconds: 2.5, max: 6 };
const WALK_SPEED = 64;
const RUN_SPEED = 116;
const ROBOT_SPEED = 44;
const BEAM_SECONDS = 1.6;
const CALL_DISTANCE = 6 * TILE;

const params = new URLSearchParams(location.search);
const canvas = document.getElementById("world-canvas");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;
const ui = art.gridSurface(VIEW.w, VIEW.h);
const uiCanvas = document.createElement("canvas");
uiCanvas.width = VIEW.w;
uiCanvas.height = VIEW.h;
const uiCtx = uiCanvas.getContext("2d");
const uiImage = new ImageData(new Uint8ClampedArray(ui.data.buffer), VIEW.w, VIEW.h);
const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

const $ = (id) => document.getElementById(id);
const el = {
  message: $("world-message"),
  live: $("world-live"),
  panel: $("panel"),
  planLine: $("plan-line"),
  connection: $("connection"),
  waiting: $("waiting"),
  next: $("next-command"),
  inFlight: $("in-flight"),
  modeLive: $("mode-live"),
  modeDemo: $("mode-demo"),
  demoControls: $("demo-controls"),
  agents: $("agents-range"),
  agentsOut: $("agents-output"),
  speed: $("speed-select"),
  restart: $("demo-restart"),
  youLine: $("you-line"),
  youChange: $("you-change"),
  warnings: $("warnings-list"),
  warningsSummary: $("warnings-summary"),
  askBar: $("ask-bar"),
  askPrompt: $("ask-prompt"),
  askCopy: $("ask-copy"),
  card: $("card"),
  cardForm: $("card-form"),
  cardName: $("card-name"),
  cardPhoto: $("card-photo"),
  cardClear: $("card-clear"),
  cardPortrait: $("card-portrait"),
  cardSprite: $("card-sprite"),
};

const app = {
  real: null,
  docs: null,
  model: null,
  world: null,
  base: null,
  mode: "live",
  sim: null,
  seed: Number(params.get("seed")) || 7,
  speed: 1,
  agents: 10,
  view: 3,
  mapCursor: 0,
  yardCursor: 0,
  laneCursor: 0,
  player: null,
  look: null,
  actors: new Map(),
  bubbles: [],
  fx: [],
  dialogue: null,
  t: 0,
  keys: new Set(),
  reduced: reducedQuery.matches,
  called: new Set(),
  follow: false,
  followAt: null,
  cam: { x: 0, y: 0 },
  cache: new Map(),
  crossAt: new Map(),
  liveSince: new Map(),
  castUntil: 0,
  firstSync: true,
  connection: "connecting",
  cardOpen: false,
  script: null,
  mirAt: null,
  lastPanel: 0,
  greeted: false,
};
window.loxperWorld = { app };

// ---------------------------------------------------------------- the owner's character (localStorage only)

const HAIR = ["#5a341a", "#16121f", "#d9a13a", "#a24a32", "#7a4a26", "#e7d7a8"];
const SHIRT = ["#3d7bd9", "#2DD4BF", "#e2443f", "#8b55c9", "#4ADE80", "#ff9a1a"];
const SKIN = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac"];

function defaultLook(name) {
  const h = art.hashString(name || "you");
  return { hair: HAIR[h % HAIR.length], skin: SKIN[(h >> 4) % SKIN.length], shirt: SHIRT[(h >> 8) % SHIRT.length], pants: "#2b2b36", shoe: "#7a4a26" };
}

function loadPlayer() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (stored?.name) return stored;
  } catch {
    // a broken entry is ignored: the card asks again
  }
  return null;
}

function savePlayer(player) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(player));
  } catch {
    // storage full or disabled: the character lives for this visit only
  }
}

// The photo, drawn to 24×24 and reduced to a few colours; hair, skin and shirt are sampled from it.
async function photoToPortrait(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
    const c = document.createElement("canvas");
    c.width = 24;
    c.height = 24;
    const g = c.getContext("2d");
    const side = Math.min(image.width, image.height);
    g.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 24, 24);
    const data = g.getImageData(0, 0, 24, 24).data;
    const pixels = [];
    for (let i = 0; i < data.length; i += 4) pixels.push([data[i], data[i + 1], data[i + 2]]);
    // k-means with a fixed start, 8 colours
    let centres = Array.from({ length: 8 }, (_, k) => pixels[Math.floor((k * pixels.length) / 8 + 12) % pixels.length].slice());
    let labels = new Array(pixels.length).fill(0);
    for (let round = 0; round < 8; round += 1) {
      labels = pixels.map((p) => {
        let best = 0;
        let bestD = Infinity;
        centres.forEach((c, k) => {
          const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
          if (d < bestD) {
            bestD = d;
            best = k;
          }
        });
        return best;
      });
      centres = centres.map((c, k) => {
        const members = pixels.filter((_, i) => labels[i] === k);
        if (!members.length) return c;
        return [0, 1, 2].map((ch) => Math.round(members.reduce((sum, p) => sum + p[ch], 0) / members.length));
      });
    }
    const hex = (c) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    const keys = "abcdefgh";
    const colors = Object.fromEntries(centres.map((c, k) => [keys[k], hex(c)]));
    const rows = [];
    for (let y = 0; y < 24; y += 1) rows.push(labels.slice(y * 24, y * 24 + 24).map((k) => keys[k]).join(""));
    const mode = (x0, y0, x1, y1) => {
      const count = new Map();
      for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) count.set(labels[y * 24 + x], (count.get(labels[y * 24 + x]) ?? 0) + 1);
      return hex(centres[[...count].sort((a, b) => b[1] - a[1])[0][0]]);
    };
    return { portrait: { rows, colors }, sampled: { hair: mode(6, 0, 18, 4), skin: mode(9, 10, 15, 15), shirt: mode(6, 21, 18, 24) } };
  } finally {
    URL.revokeObjectURL(url);
  }
}

let cardDraft = null;

function openCard() {
  app.cardOpen = true;
  const current = loadPlayer();
  cardDraft = current ? { ...current } : { name: "", look: null, portrait: null };
  el.cardName.value = cardDraft.name ?? "";
  el.cardPhoto.value = "";
  drawCardPreview();
  el.card.hidden = false;
  el.cardName.focus();
}

function drawCardPreview() {
  const look = cardDraft.look ?? defaultLook(el.cardName.value);
  const pc = el.cardPortrait.getContext("2d");
  pc.clearRect(0, 0, 24, 24);
  if (cardDraft.portrait) art.sprite(art.canvasSurface(pc), cardDraft.portrait.rows, cardDraft.portrait.colors, 0, 0);
  else art.text(art.canvasSurface(pc), "?", 10, 8, "#b9a7d9");
  const sc = el.cardSprite.getContext("2d");
  sc.clearRect(0, 0, 12, 18);
  art.paintPlayer(art.canvasSurface(sc), look, "down", 0, 0, 0);
}

el.cardName.addEventListener("input", () => {
  if (!cardDraft.portrait) cardDraft.look = null;
  drawCardPreview();
});
el.cardPhoto.addEventListener("change", async () => {
  const file = el.cardPhoto.files?.[0];
  if (!file) return;
  try {
    const { portrait, sampled } = await photoToPortrait(file);
    cardDraft.portrait = portrait;
    cardDraft.look = { ...defaultLook(el.cardName.value), ...sampled };
  } catch {
    cardDraft.portrait = null;
  }
  drawCardPreview();
});
el.cardClear.addEventListener("click", () => {
  cardDraft.portrait = null;
  cardDraft.look = null;
  el.cardPhoto.value = "";
  drawCardPreview();
});
el.cardForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = el.cardName.value.trim().slice(0, 24) || "Owner";
  const player = { name, look: cardDraft.look ?? defaultLook(name), portrait: cardDraft.portrait ?? null };
  savePlayer(player);
  usePlayer(player);
  el.card.hidden = true;
  app.cardOpen = false;
  canvas.focus();
  arrive();
});

function usePlayer(player) {
  app.look = player.look ?? defaultLook(player.name);
  app.playerInfo = player;
  el.youLine.textContent = `${player.name}${player.portrait ? ", with a photo portrait" : ""}.`;
}

// ---------------------------------------------------------------- data

async function fetchJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

async function pollState() {
  try {
    const state = await fetchJson("/state.json");
    app.connection = "ok";
    const first = !app.real;
    const previous = app.real;
    app.real = state;
    if (first) {
      el.message.textContent = "";
      if (state.example || params.get("mode") === "demo") app.mode = params.get("mode") === "live" ? "live" : "demo";
      if (params.get("mode") === "demo") app.mode = "demo";
    }
    refreshWorld();
    if (app.mode === "live" && previous && !first) diffLive(previous, state);
    if (first) afterFirstLoad();
    renderPanel();
  } catch (error) {
    app.connection = "error";
    if (!app.real) el.message.textContent = `Could not read /state.json (${error.message}). Is the plan-view server running?`;
    renderPanel();
  }
}

async function pollDocs() {
  try {
    const docs = await fetchJson("/docs.json");
    const changed = JSON.stringify(docs.files) !== JSON.stringify(app.docs?.files);
    app.docs = docs;
    if (changed) {
      app.model = buildOverviewModel(docs.files ?? {});
      if (app.real) refreshWorld();
      renderPanel();
    }
  } catch {
    // the world still works without the docs: no archive, no checkpoint details
  }
}

function refreshWorld() {
  if (!app.real) return;
  const options = { biome: params.get("biome"), build: params.get("build") };
  const next = buildWorld(app.real, app.model, options);
  if (app.world && next.signature === app.world.signature && app.world.biome === next.biome) {
    // the same map: keep it (statuses and robots come from the state every frame)
    app.world.things = next.things.map((t) => t);
    return;
  }
  const hadWorld = Boolean(app.world);
  app.world = next;
  app.cache.clear();
  const g = art.gridSurface(next.w, next.h);
  art.paintWorldBase(g, next);
  const base = document.createElement("canvas");
  base.width = next.w;
  base.height = next.h;
  base.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(g.data.buffer), next.w, next.h), 0, 0);
  app.base = base;
  app.actors.clear();
  app.firstSync = true;
  if (!app.player) app.player = { x: next.spawn.x, y: next.spawn.y, dir: "down", step: 0, moving: false };
  else if (blocked(app.player.x, app.player.y)) Object.assign(app.player, { x: next.spawn.x, y: next.spawn.y });
  app.player.x = Math.max(16, Math.min(next.w - 16, app.player.x));
  app.player.y = Math.max(24, Math.min(next.h - 16, app.player.y));
  if (app.mode === "demo" && (hadWorld || !app.sim)) startSim();
}

function shown() {
  return app.mode === "demo" && app.sim ? app.sim.state : app.real;
}

// ---------------------------------------------------------------- Live and Demo

function startSim() {
  if (!app.real) return;
  app.sim = createSim(app.real, { agents: app.agents, seed: app.seed++ });
  app.actors.clear();
  app.bubbles = [];
  app.crossAt.clear();
  app.firstSync = true;
}

function setMode(mode) {
  app.mode = mode;
  const demo = mode === "demo";
  el.modeLive.setAttribute("aria-pressed", String(!demo));
  el.modeDemo.setAttribute("aria-pressed", String(demo));
  el.demoControls.hidden = !demo;
  canvas.classList.toggle("is-demo", demo);
  document.title = demo ? "DEMO · World · plan-view" : "World · plan-view";
  if (demo) startSim();
  else {
    app.sim = null;
    app.actors.clear();
    app.bubbles = [];
    app.firstSync = true;
  }
  renderPanel();
}

el.modeLive.addEventListener("click", () => setMode("live"));
el.modeDemo.addEventListener("click", () => setMode("demo"));
el.agents.addEventListener("input", () => {
  app.agents = Number(el.agents.value);
  el.agentsOut.textContent = String(app.agents);
  app.sim?.setAgents(app.agents);
});
el.speed.addEventListener("change", () => {
  app.speed = Number(el.speed.value) || 1;
});
el.restart.addEventListener("click", () => setMode("demo"));
for (const button of document.querySelectorAll("[data-view]")) button.addEventListener("click", () => setView(Number(button.dataset.view)));
el.youChange.addEventListener("click", () => openCard());
el.askCopy.addEventListener("click", () => copyPrompt(el.askPrompt.value));

// ---------------------------------------------------------------- talk

const shortTitle = (taskId) => {
  const title = findTask(shown(), taskId)?.task?.title ?? taskId;
  return title.length > 26 ? `${title.slice(0, 25).trimEnd()}…` : title;
};

function say(actorId, text) {
  if (!text) return;
  const actor = app.actors.get(actorId);
  app.bubbles = app.bubbles.filter((b) => b.actorId !== actorId);
  const color = actor ? CREW[actor.robot]?.color ?? "#f6e6c8" : "#f6e6c8";
  app.bubbles.push({ actorId, text, color, born: app.t, x: actor?.x ?? null, y: actor?.y ?? null });
  while (app.bubbles.length > TALK.max) app.bubbles.shift();
  const name = actor?.name ?? CREW[actor?.robot]?.name ?? "";
  el.live.textContent = `${name ? `${name}: ` : ""}${text}`;
  if (actor && actor.robot !== "mira") app.followAt = actorId;
}

function cast() {
  app.castUntil = app.t + 1.4;
}

function handleSimEvents(events) {
  for (const e of events) {
    const m = e.milestoneId;
    const task = e.taskId;
    const worker = task && e.robot ? `task:${task}:${e.robot}` : null;
    switch (e.type) {
      case "summon":
        cast();
        say("mira", summonLine(e.robot, { name: e.name, task, m }));
        break;
      case "arrive":
        say(worker, line(e.robot, "start", { task, title: shortTitle(task), demo: true, n: e.ac, k: e.k, fromQa: e.fromQa }));
        break;
      case "built":
        say(`task:${task}:bram`, line("bram", "built", { task, demo: true }));
        break;
      case "verdict-pass":
        say(`task:${task}:toma`, line("toma", "verdict-pass", { task, demo: true, n: e.ac }));
        break;
      case "verdict-fail":
        app.crossAt.set(task, app.t);
        say(`task:${task}:toma`, line("toma", "verdict-fail", { task, demo: true, k: e.k }));
        break;
      case "rework-done":
        say(`task:${task}:mendel`, line("mendel", "mended", { task }));
        break;
      case "landed":
        if (!e.committed) say("mira", line("mira", "landed", { task }));
        break;
      case "check-start":
        cast();
        say("mira", summonLine("toma", { name: "Toma", m, check: true }));
        break;
      case "check-look":
        say(`check:${m}`, line("toma", "check-look", { task }));
        break;
      case "check-done":
        say(`check:${m}`, line("toma", "check-done", { m, n: e.n }));
        break;
      case "qa-start":
        cast();
        say("mira", summonLine("nixie", { name: "Vida", m }));
        break;
      case "qa-try":
        say(`qa:${m}`, line("nixie", "qa-try", { task, input: e.input }));
        break;
      case "qa-find":
        app.crossAt.set(task, app.t);
        say(`qa:${m}`, line("nixie", "found", { task, demo: true, title: shortTitle(task) }));
        break;
      case "qa-done":
        say(`qa:${m}`, line("nixie", e.n ? "qa-done-found" : "qa-done", { m, n: e.n }));
        if (e.last) app.mirAt = app.t + 1.5;
        break;
      default:
    }
  }
}

// Live: the lines come from the differences between two answers of /state.json, and from nothing else.
function diffLive(previous, next) {
  const before = new Map((previous.inFlight ?? []).map((e) => [e.taskId, e.role]));
  const after = new Map((next.inFlight ?? []).map((e) => [e.taskId, e.role]));
  const names = crewNames(next.inFlight);
  for (const [taskId, role] of after) {
    if (before.get(taskId) === role) continue;
    if (WORKER_ROLES.includes(role)) {
      cast();
      const robot = ROBOT_BY_ROLE[role];
      say("mira", summonLine(robot, { name: names.get(taskId) ?? CREW[robot].name, task: taskId }));
    } else if (role === "landing") say("mira", line("mira", "landed", { task: taskId }));
  }
  for (const [taskId, role] of before) {
    if (after.get(taskId) === role) continue;
    const status = displayStatus(findTask(next, taskId)?.task);
    const robot = ROBOT_BY_ROLE[role];
    const id = `task:${taskId}:${robot}`;
    if (role === "implementer") {
      if (status === "BLOCKED") say(id, line("bram", "blocked", { task: taskId }));
      else if (status !== "TODO" && status !== "BUILDING") say(id, line("bram", "built", { task: taskId }));
    } else if (role === "verifier") {
      if (status === "REWORK") {
        app.crossAt.set(taskId, app.t);
        say(id, line("toma", "verdict-fail", { task: taskId }));
      } else if (status === "QA" || status === "DONE") say(id, line("toma", "verdict-pass", { task: taskId }));
    } else if (role === "reworker") say(id, line("mendel", "mended", { task: taskId }));
  }
  for (const milestone of next.milestones ?? []) {
    const was = (previous.milestones ?? []).find((m) => m.id === milestone.id)?.qa?.state ?? null;
    const now = milestone.qa?.state ?? null;
    if (now === "working" && was !== "working") {
      cast();
      say("mira", summonLine("nixie", { name: "Vida", m: milestone.id }));
    }
    if (was === "working" && now === "done") say(`qa:${milestone.id}`, line("nixie", milestone.qa.findings ? "qa-done-found" : "qa-done", { m: milestone.id, n: milestone.qa.findings }));
  }
}

// ---------------------------------------------------------------- actors

function laneOrder(milestone) {
  return [...(milestone.tasks ?? [])].sort((a, b) => (a.wave ?? 1) - (b.wave ?? 1) || a.id.localeCompare(b.id, "en", { numeric: true }));
}

function desiredActors(state) {
  const world = app.world;
  const list = [];
  if (!world || !state) return list;
  const sim = state.sim ?? null;
  const names = crewNames(state.inFlight);
  for (const entry of state.inFlight ?? []) {
    if (!WORKER_ROLES.includes(entry.role)) continue;
    const at = findLot(world, entry.taskId);
    if (!at) continue;
    const robot = ROBOT_BY_ROLE[entry.role];
    const spot = workSpot(at.lot);
    list.push({ id: `task:${entry.taskId}:${robot}`, robot, x: spot.x, y: spot.y, flipX: true, name: names.get(entry.taskId) ?? CREW[robot].name, taskId: entry.taskId, mode: "work", arrived: sim ? Boolean(sim.tasks?.[entry.taskId]?.arrived) : null });
  }
  const walking = (state.milestones ?? []).filter((m) => m.qa?.state === "working");
  walking.forEach((milestone, index) => {
    const order = laneOrder(milestone);
    if (!order.length) return;
    let taskId;
    let mode = "work";
    let arrived = null;
    if (sim?.qa && sim.milestoneId === milestone.id) {
      taskId = sim.qa.taskId ?? order[order.length - 1].id;
      mode = sim.qa.mode === "look" ? "work" : "walk";
      arrived = sim.qa.arrived;
    } else taskId = order[Math.floor(app.t / 5) % order.length].id;
    const at = findLot(world, taskId);
    if (!at) return;
    const spot = lookSpot(at.lot);
    list.push({ id: `qa:${milestone.id}`, robot: "nixie", x: spot.x, y: spot.y, flipX: false, name: walking.length > 1 ? `Vida ${index + 1}` : "Vida", taskId, milestoneId: milestone.id, mode, arrived, alert: Boolean(sim?.qa?.alert) });
  });
  if (sim?.check?.state === "working" && sim.check.taskId) {
    const at = findLot(world, sim.check.taskId);
    if (at) {
      const spot = lookSpot(at.lot);
      list.push({ id: `check:${sim.milestoneId}`, robot: "toma", x: spot.x, y: spot.y, flipX: false, name: "Toma", taskId: sim.check.taskId, milestoneId: sim.milestoneId, mode: sim.check.mode === "look" ? "work" : "walk", arrived: sim.check.arrived });
    }
  }
  const present = new Set(list.map((a) => a.robot));
  for (const robot of ["bram", "toma", "nixie", "mendel"]) {
    const spot = world.dock[robot];
    if (spot && !present.has(robot)) list.push({ id: `dock:${robot}`, robot, x: spot.x, y: spot.y, flipX: false, name: null, mode: "idle", dock: true });
  }
  list.push({ id: "mira", robot: "mira", x: world.stand.x, y: world.stand.y, flipX: false, name: "Sveta", mode: "mira" });
  return list;
}

function syncActors(dt) {
  const state = shown();
  const desired = desiredActors(state);
  const instant = app.firstSync || app.reduced;
  const seen = new Set();
  for (const d of desired) {
    seen.add(d.id);
    let a = app.actors.get(d.id);
    if (!a) {
      const beams = !instant && d.mode !== "mira" && !d.dock;
      a = { ...d, state: beams ? "beam" : "here", since: app.t, alpha: beams ? 0 : 1, phase: art.hashString(d.id) % 97 };
      if (d.dock && !instant) {
        a.state = "fadein";
        a.alpha = 0;
      }
      app.actors.set(d.id, a);
      continue;
    }
    Object.assign(a, { name: d.name, taskId: d.taskId, mode: d.mode, alert: d.alert, arrived: d.arrived, flipX: a.state === "walk" ? a.flipX : d.flipX });
    if (a.state === "leave") Object.assign(a, { state: "here", alpha: 1 });
    if (Math.abs(a.x - d.x) > 0.5 || Math.abs(a.y - d.y) > 0.5) {
      if (app.reduced) Object.assign(a, { x: d.x, y: d.y });
      else if (a.state !== "beam") {
        a.state = "walk";
        a.tx = d.x;
        a.ty = d.y;
      }
    }
  }
  for (const a of app.actors.values()) {
    if (seen.has(a.id) || a.state === "leave") continue;
    if (instant) app.actors.delete(a.id);
    else Object.assign(a, { state: "leave", since: app.t, name: a.dock ? null : a.name });
  }
  for (const a of [...app.actors.values()]) updateActor(a, dt);
  app.firstSync = false;
}

function updateActor(a, dt) {
  const age = app.t - a.since;
  if (a.state === "beam") {
    const done = a.arrived === true || (a.arrived === null && age >= BEAM_SECONDS) || age >= BEAM_SECONDS * 3;
    a.beam = Math.min(1, age / BEAM_SECONDS);
    a.alpha = Math.max(0, Math.min(1, (age - BEAM_SECONDS * 0.45) / (BEAM_SECONDS * 0.4)));
    if (done && age >= 0.6) {
      Object.assign(a, { state: "here", alpha: 1, beam: null });
      if (!app.sim && a.taskId && a.mode === "work" && a.robot !== "nixie") say(a.id, line(a.robot, "start", { task: a.taskId, title: shortTitle(a.taskId) }));
    }
  } else if (a.state === "fadein") {
    a.alpha = Math.min(1, age / 0.6);
    if (a.alpha >= 1) a.state = "here";
  } else if (a.state === "walk") {
    const dx = a.tx - a.x;
    const dy = a.ty - a.y;
    const dist = Math.hypot(dx, dy);
    const stepLen = ROBOT_SPEED * dt;
    if (dist <= stepLen) Object.assign(a, { x: a.tx, y: a.ty, state: "here" });
    else {
      a.x += (dx / dist) * stepLen;
      a.y += (dy / dist) * stepLen;
      if (Math.abs(dx) > 1) a.flipX = dx > 0;
    }
  } else if (a.state === "leave") {
    if (a.dock) {
      a.alpha = Math.max(0, 1 - age / 0.6);
      if (age >= 0.6) app.actors.delete(a.id);
      return;
    }
    if (age < 0.6) {
      a.y += 16 * dt;
      a.beam = null;
    } else {
      a.beam = Math.min(1, 0.5 + (age - 0.6) / 1.6);
      a.alpha = Math.max(0, 1 - (age - 0.6) / 0.8);
    }
    if (age >= 1.6) app.actors.delete(a.id);
  }
}

function frameFor(a) {
  const t = app.t + a.phase;
  if (app.reduced) return a.mode === "work" && a.state === "here" ? "work" : "rest";
  if (a.state === "walk" || (a.state === "leave" && app.t - a.since < 0.6)) return Math.floor(t * 6) % 2 ? "tap" : "rest";
  if (a.robot === "mira") {
    if (app.castUntil > app.t || (app.mirAt && app.t - app.mirAt < 2)) return Math.floor(t * 3) % 2 ? "work" : "work2";
    if ((shown()?.inFlight ?? []).length) return Math.floor(t * 0.7) % 6 === 0 ? "talk" : Math.floor(t * 4) % 23 === 0 ? "blink" : "rest";
  }
  if (a.mode === "work" && a.state === "here") {
    if (a.alert) return Math.floor(t * 6) % 2 ? "talk" : "talk2";
    const rate = { bram: 2.6, toma: 0.8, mendel: 3.5, nixie: 1.4 }[a.robot] ?? 1;
    return Math.floor(t * rate) % 2 ? "work" : "work2";
  }
  const cycle = t % 11;
  if (cycle < 0.15 || (cycle > 5 && cycle < 5.15)) return "blink";
  if (cycle > 7 && cycle < 8.6) return cycle < 7.4 || cycle > 8.2 ? "mid" : "sip";
  if (cycle > 2 && cycle < 3.2) return Math.floor(t * 3) % 2 ? "tap" : "rest";
  return Math.floor(t * 1.1) % 2 ? "breathe" : "rest";
}

const TOOL = { bram: "hammer", toma: "lens", mendel: "wrench", nixie: "staff" };

// ---------------------------------------------------------------- the owner walking

function blocked(x, y) {
  const world = app.world;
  if (!world) return true;
  for (const [px, py] of [[x - 4, y - 3], [x + 3, y - 3], [x - 4, y], [x + 3, y]]) {
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    if (tx < 0 || ty < 0 || tx >= world.tilesW || ty >= world.tilesH) return true;
    if (world.solid[ty * world.tilesW + tx]) return true;
  }
  return false;
}

function movePlayer(dt) {
  const p = app.player;
  if (!p) return;
  let dx = 0;
  let dy = 0;
  const keys = app.script ? app.script.keys : app.keys;
  if (keys.has("ArrowLeft") || keys.has("KeyA")) dx -= 1;
  if (keys.has("ArrowRight") || keys.has("KeyD")) dx += 1;
  if (keys.has("ArrowUp") || keys.has("KeyW")) dy -= 1;
  if (keys.has("ArrowDown") || keys.has("KeyS")) dy += 1;
  p.moving = Boolean(dx || dy);
  if (!p.moving) {
    p.step = 0;
    return;
  }
  if (app.follow && !app.script) app.follow = false;
  const speed = (keys.has("ShiftLeft") || keys.has("ShiftRight") ? RUN_SPEED : WALK_SPEED) * dt;
  const len = Math.hypot(dx, dy);
  const nx = p.x + (dx / len) * speed;
  const ny = p.y + (dy / len) * speed;
  const before = { x: p.x, y: p.y };
  if (!blocked(nx, p.y)) p.x = nx;
  if (!blocked(p.x, ny)) p.y = ny;
  p.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
  p.walked = (p.walked ?? 0) + Math.hypot(p.x - before.x, p.y - before.y);
  p.step = Math.floor(p.walked / 7) % 2;
  p.stuck = p.x === before.x && p.y === before.y;
}

function teleport(x, y) {
  if (!app.player) return;
  Object.assign(app.player, { x, y, dir: "down" });
  if (!app.reduced) app.fx.push({ kind: "beam", x, y, born: app.t, color: "#fff1a8", life: 1.2 });
}

// ---------------------------------------------------------------- what the owner stands at

function nearestTarget() {
  const p = app.player;
  const world = app.world;
  if (!p || !world) return null;
  const px = p.x;
  const py = p.y - 6;
  let best = null;
  const consider = (target, d) => {
    if (d < (best?.d ?? Infinity)) best = { ...target, d };
  };
  for (const a of app.actors.values()) {
    if (a.state === "leave" || a.alpha === 0) continue;
    const d = Math.hypot(a.x - px, a.y - 8 - py) - 6;
    if (d < 22) consider({ type: "robot", robot: a.robot, taskId: a.mode === "work" ? a.taskId : null, name: a.name ?? CREW[a.robot].name, milestoneId: a.milestoneId, actorId: a.id }, d);
  }
  for (const yard of world.yards) for (const lot of yard.lots) {
    if (px < lot.x - 4 || px > lot.x + 52 || py < lot.y - 6 || py > lot.y + 60) continue;
    consider({ type: "lot", taskId: lot.taskId }, Math.hypot(lot.x + 24 - px, lot.y + 24 - py) * 0.6 + 4);
  }
  for (const thing of world.things) {
    const boxes = thing.solids?.length ? thing.solids : [{ x: 0, y: 0, w: thing.w, h: thing.h }];
    for (const r of boxes) {
      const x0 = thing.x + r.x - 12;
      const y0 = thing.y + r.y - 12;
      const x1 = thing.x + r.x + r.w + 12;
      const y1 = thing.y + r.y + r.h + 14;
      if (px < x0 || px > x1 || py < y0 || py > y1) continue;
      const dx = Math.max(thing.x + r.x - px, 0, px - (thing.x + r.x + r.w));
      const dy = Math.max(thing.y + r.y - py, 0, py - (thing.y + r.y + r.h));
      consider({ type: "thing", id: thing.id }, Math.hypot(dx, dy) + 6);
    }
  }
  return best;
}

function targetLabel(target) {
  if (!target) return null;
  if (target.type === "robot") return target.taskId ? `${target.name} · ${target.taskId}` : target.name;
  if (target.type === "lot") {
    const task = findTask(shown(), target.taskId)?.task;
    return `${target.taskId} ${task?.title ?? ""}`.trim();
  }
  return app.world.things.find((t) => t.id === target.id)?.title ?? target.id;
}

// ---------------------------------------------------------------- conversations

function openTalk(target) {
  if (!app.world) return;
  const state = shown();
  let extra = {};
  if (target.type === "robot" && target.taskId && state?.sim?.tasks?.[target.taskId]) {
    const s = state.sim.tasks[target.taskId];
    extra = { acCount: s.acCount, failedAc: s.failedAc, fromQa: s.fromQa };
  }
  const conv = conversation({ ...target, ...extra }, app.world, state, app.model, { name: app.playerInfo?.name ?? "friend" }, { realState: app.real, demo: app.mode === "demo" });
  const you = app.playerInfo?.portrait ? { rows: app.playerInfo.portrait.rows, colors: app.playerInfo.portrait.colors } : null;
  app.dialogue = { ...conv, target, page: 0, typed: app.reduced ? Infinity : 0, choice: 0, ask: null, you };
  el.live.textContent = `${conv.speaker}: ${conv.lines.join(" ")}`;
  el.askBar.hidden = true;
}

function closeTalk(sayBye = false) {
  const d = app.dialogue;
  app.dialogue = null;
  el.askBar.hidden = true;
  canvas.focus();
  if (sayBye && d?.target?.type === "robot") {
    const actor = d.target.actorId ?? (d.target.robot === "mira" ? "mira" : null);
    if (actor) say(actor, line(d.target.robot, "bye", { cmd: nextCommand(app.real, app.model).command }));
  }
}

function copyPrompt(prompt) {
  if (!navigator.clipboard?.writeText) return;
  navigator.clipboard.writeText(prompt).then(
    () => {
      if (app.dialogue?.ask) app.dialogue.ask.copied = true;
    },
    () => {},
  );
}

function dialogueKey(code) {
  const d = app.dialogue;
  if (!d) return;
  if (code === "Escape") return closeTalk();
  if (d.ask) {
    if (["Space", "Enter", "KeyE"].includes(code)) closeTalk();
    return;
  }
  const page = d.lines[d.page] ?? "";
  const typedAll = d.typed >= page.length;
  const last = d.page >= d.lines.length - 1;
  if (code === "ArrowUp" || code === "KeyW") d.choice = (d.choice + d.options.length - 1) % d.options.length;
  else if (code === "ArrowDown" || code === "KeyS") d.choice = (d.choice + 1) % d.options.length;
  else if (["Space", "Enter", "KeyE"].includes(code)) {
    if (!typedAll) d.typed = Infinity;
    else if (!last) {
      d.page += 1;
      d.typed = app.reduced ? Infinity : 0;
    } else choose(d.options[d.choice]);
  }
}

function choose(option) {
  if (!option) return closeTalk();
  if (option.action === "bye") return closeTalk(true);
  if (option.action === "ask") {
    app.dialogue.ask = { prompt: option.prompt, note: option.note, copied: false };
    el.askPrompt.value = option.prompt;
    el.askBar.hidden = false;
    el.askPrompt.select();
    copyPrompt(option.prompt);
    return;
  }
  if (option.next) openTalk({ ...app.dialogue.target, topic: option.next });
}

// ---------------------------------------------------------------- views and keys

function setView(view) {
  app.view = view;
  if (view === 2) {
    const index = yardIndexAt(app.player);
    app.yardCursor = index >= 0 ? index : app.yardCursor;
    app.laneCursor = 0;
  }
  if (view === 1) {
    const index = yardIndexAt(app.player);
    if (index >= 0) app.mapCursor = index;
  }
}

function yardIndexAt(point) {
  if (!app.world || !point) return -1;
  const yards = app.world.yards;
  const inside = yards.findIndex((y) => point.x >= y.rect.x && point.x <= y.rect.x + y.rect.w && point.y >= y.rect.y && point.y <= y.rect.y + y.rect.h);
  if (inside >= 0) return inside;
  let best = -1;
  let bestD = Infinity;
  yards.forEach((y, i) => {
    const d = Math.hypot(y.rect.x + y.rect.w / 2 - point.x, y.rect.y - point.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

function goToYard(index, laneIndex = null) {
  const yard = app.world?.yards[index];
  if (!yard) return;
  if (laneIndex != null && yard.lanes[laneIndex]) teleport(yard.rect.x + 40, yard.lanes[laneIndex].y + 4 + 40);
  else teleport(yard.sign.x + 24, yard.sign.y + 46);
  setView(3);
}

window.addEventListener("keydown", (event) => {
  if (app.cardOpen) return;
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.target instanceof HTMLTextAreaElement) {
    if (event.code === "Escape") canvas.focus();
    return;
  }
  const code = event.code;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(code)) event.preventDefault();
  if (code === "Tab") {
    el.panel.hidden = !el.panel.hidden;
    renderPanel(true);
    return;
  }
  if (app.dialogue) return dialogueKey(code);
  if (code === "Escape") {
    if (!el.panel.hidden) el.panel.hidden = true;
    else if (app.view !== 3) setView(3);
    app.follow = false;
    return;
  }
  if (code === "Digit1") return setView(1);
  if (code === "Digit2") return setView(2);
  if (code === "Digit3") return setView(3);
  if (code === "KeyM") return setView(app.view === 1 ? 3 : 1);
  if (code === "KeyF" && !event.metaKey && !event.ctrlKey) {
    app.follow = !app.follow;
    return;
  }
  if (app.view === 1) {
    const n = app.world?.yards.length ?? 0;
    if (!n) return;
    if (code === "ArrowLeft" || code === "ArrowUp") app.mapCursor = (app.mapCursor + n - 1) % n;
    if (code === "ArrowRight" || code === "ArrowDown") app.mapCursor = (app.mapCursor + 1) % n;
    if (code === "Enter" || code === "Space") goToYard(app.mapCursor);
    return;
  }
  if (app.view === 2) {
    const n = app.world?.yards.length ?? 0;
    if (!n) return;
    const lanes = app.world.yards[app.yardCursor]?.lanes.length ?? 0;
    if (code === "ArrowLeft") app.yardCursor = (app.yardCursor + n - 1) % n;
    if (code === "ArrowRight") app.yardCursor = (app.yardCursor + 1) % n;
    if (code === "ArrowUp" && lanes) app.laneCursor = (app.laneCursor + lanes - 1) % lanes;
    if (code === "ArrowDown" && lanes) app.laneCursor = (app.laneCursor + 1) % lanes;
    if (code === "Enter" || code === "Space") goToYard(app.yardCursor, lanes ? app.laneCursor : null);
    return;
  }
  if (["Space", "Enter", "KeyE"].includes(code)) {
    const target = nearestTarget();
    if (target) openTalk(target);
    return;
  }
  app.keys.add(code);
});
window.addEventListener("keyup", (event) => app.keys.delete(event.code));
window.addEventListener("blur", () => app.keys.clear());
reducedQuery.addEventListener?.("change", () => {
  app.reduced = reducedQuery.matches;
});

// ---------------------------------------------------------------- the scene for this frame

function buildScene(target) {
  const state = shown();
  const world = app.world;
  const sim = state?.sim ?? null;
  const lots = new Map();
  const progress = new Map();
  for (const milestone of state?.milestones ?? []) for (const task of milestone.tasks ?? []) {
    const status = displayStatus(task);
    let p = 0;
    if (sim?.tasks?.[task.id]) p = sim.tasks[task.id].progress;
    else if (status === "BUILDING") {
      if (!app.liveSince.has(task.id)) app.liveSince.set(task.id, app.t - 15);
      p = 0.9 * (1 - Math.exp(-(app.t - app.liveSince.get(task.id)) / 45));
    }
    if (status !== "BUILDING") app.liveSince.delete(task.id);
    progress.set(task.id, status === "BUILDING" ? p : 0.4);
    lots.set(task.id, {
      status,
      kind: task.kind,
      schemaChange: task.schemaChange,
      inFlight: Boolean(task.inFlight && WORKER_ROLES.includes(task.inFlight.role)),
      progress: p,
      landing: task.inFlight?.role === "landing",
      finding: task.qaFindings && milestone.qa?.state === "working",
      crossAt: app.crossAt.has(task.id) ? app.crossAt.get(task.id) - app.t + app.t : null,
    });
  }
  // the cross shows for 2.6 s after a failed check
  for (const [taskId, at] of app.crossAt) {
    const look = lots.get(taskId);
    if (look) look.crossAt = app.t - at < 2.6 ? at : null;
    if (app.t - at > 3) app.crossAt.delete(taskId);
  }
  const waiting = waitingForYou(app.real, app.model);
  const whoWaits = new Map(waiting.map((w) => [w.who, w]));
  const actors = [];
  for (const a of app.actors.values()) {
    let alert = a.alert;
    if (a.robot === "mira" && waiting.some((w) => ["mira", "checkpoint"].includes(w.who) || w.who.startsWith("yardsign:"))) alert = true;
    if (a.robot === "nixie" && whoWaits.has("nixie")) alert = true;
    if (a.taskId && whoWaits.has(`lot:${a.taskId}`)) alert = true;
    const near = app.player && Math.hypot(a.x - app.player.x, a.y - app.player.y) < 56;
    actors.push({ robot: a.robot, frame: frameFor(a), x: a.x, y: a.y, flipX: a.flipX, alpha: a.alpha, beam: a.beam ?? null, name: a.dock && !near ? null : a.name ?? CREW[a.robot].name, alert, tool: a.mode === "work" && a.state === "here" ? TOOL[a.robot] : a.robot === "mira" && app.castUntil > app.t ? "motes" : null });
  }
  const alerts = [];
  for (const w of waiting) {
    if (w.who.startsWith("lot:")) {
      const at = findLot(world, w.who.slice(4));
      if (at) alerts.push({ x: at.lot.x + 24, y: at.lot.y - 13 });
    } else {
      const thing = world.things.find((t) => t.id === w.who);
      if (thing && !alerts.some((a) => a.id === thing.id)) alerts.push({ id: thing.id, x: thing.x + Math.floor(thing.w / 2), y: thing.y - 14 });
    }
  }
  const board = world.things.find((t) => t.kind === "board");
  if (board && waiting.length) alerts.push({ x: board.x + 16, y: board.y - 14 });
  // more than one yard at work: a small Sveta marker at each, with the milestone
  const liveYards = new Set((state?.inFlight ?? []).map((e) => e.milestone).filter(Boolean));
  const markers = liveYards.size > 1 ? [...liveYards].map((id) => world.yards.find((y) => y.milestoneId === id)).filter(Boolean) : [];
  // dependency lines for the lot the owner stands at
  const edges = [];
  const highlight = target?.type === "lot" ? target.taskId : target?.type === "robot" ? target.taskId : null;
  if (highlight) {
    const found = findTask(state, highlight);
    const here = findLot(world, highlight);
    if (found && here) {
      for (const dep of found.task.dependsOn ?? []) for (const id of dep.resolved ?? []) {
        const from = findLot(world, id);
        if (from && from.yard === here.yard) edges.push({ kind: "needs", from: { x: from.lot.x + 44, y: from.lot.y + 26 }, to: { x: here.lot.x + 4, y: here.lot.y + 26 } });
      }
      for (const task of found.milestone.tasks ?? []) if ((task.dependsOn ?? []).some((d) => (d.resolved ?? []).includes(highlight))) {
        const to = findLot(world, task.id);
        if (to) edges.push({ kind: "waits", from: { x: here.lot.x + 44, y: here.lot.y + 20 }, to: { x: to.lot.x + 4, y: to.lot.y + 20 } });
      }
    }
  }
  const things = new Map();
  const stand = world.things.find((t) => t.kind === "stand");
  if (stand) things.set(stand.id, { state: (state?.inFlight ?? []).length || (state?.milestones ?? []).some((m) => m.qa?.state === "working") ? "conducting" : "idle" });
  if (board) things.set(board.id, { state: waiting.length });
  const fx = app.fx.map((f) => ({ ...f, t: f.kind === "beam" ? (app.t - f.born) / f.life : app.t }));
  return {
    reducedMotion: app.reduced,
    lots,
    things,
    actors,
    alerts,
    markers,
    edges,
    fx,
    highlightTaskId: target?.type === "lot" ? target.taskId : null,
    monumentSegments: monumentSegments(world, state, progress),
    player: app.player ? { look: app.look, dir: app.player.dir, step: app.player.moving ? app.player.step : 0, x: app.player.x, y: app.player.y } : null,
    waiting,
  };
}

// ---------------------------------------------------------------- drawing

function cached(key, w, h, paint) {
  let image = app.cache.get(key);
  if (image) return image;
  const g = art.gridSurface(Math.max(1, w), Math.max(1, h));
  paint(g);
  image = document.createElement("canvas");
  image.width = g.w;
  image.height = g.h;
  image.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(g.data.buffer), g.w, g.h), 0, 0);
  if (app.cache.size > 1800) for (const k of [...app.cache.keys()].slice(0, 600)) app.cache.delete(k);
  app.cache.set(key, image);
  return image;
}

function updateCamera(dt) {
  const world = app.world;
  let target = app.player;
  if (app.follow) {
    const a = app.actors.get(app.followAt) ?? [...app.actors.values()].find((x) => x.mode === "work");
    if (a) target = a;
  }
  if (!target) return;
  const want = { x: Math.round(target.x - VIEW.w / 2), y: Math.round(target.y - 10 - VIEW.h / 2) };
  const clamp = (v, max) => Math.max(0, Math.min(Math.max(0, max), v));
  want.x = clamp(want.x, world.w - VIEW.w);
  want.y = clamp(want.y, world.h - VIEW.h);
  if (world.w < VIEW.w) want.x = Math.round((world.w - VIEW.w) / 2);
  if (world.h < VIEW.h) want.y = Math.round((world.h - VIEW.h) / 2);
  if (app.follow && !app.reduced) {
    const k = Math.min(1, dt * 3);
    app.cam.x += (want.x - app.cam.x) * k;
    app.cam.y += (want.y - app.cam.y) * k;
  } else app.cam = want;
}

function render(target) {
  const world = app.world;
  ui.data.fill(0);
  ctx.fillStyle = "#12162a";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const scene = buildScene(target);
  const state = shown();
  const statuses = new Map([...scene.lots].map(([id, look]) => [id, look.status]));
  const progressByMilestone = new Map((state?.milestones ?? []).map((m) => [m.id, progressOf(m.tasks)]));
  if (app.view === 3) {
    const cx = Math.round(app.cam.x);
    const cy = Math.round(app.cam.y);
    ctx.drawImage(app.base, -cx, -cy);
    const screen = art.canvasSurface(ctx);
    for (const d of art.sceneDrawables(world, scene, app.t)) {
      if (d.key) {
        if (d.x - cx > VIEW.w || d.y - cy > VIEW.h || d.x + d.w - cx < 0 || d.y + d.h - cy < 0) continue;
        ctx.drawImage(cached(d.key, d.w, d.h, d.paint), d.x - cx, d.y - cy);
      } else {
        ctx.save();
        ctx.translate(-cx, -cy);
        d.paint(screen);
        ctx.restore();
      }
    }
    const shifted = art.offsetSurface(ui, -cx, -cy);
    for (const marker of scene.markers) {
      art.paintRobot(shifted, "mira", "rest", marker.sign.x + 48, marker.sign.y - 2, { alpha: 0.75 });
      art.paintTag(shifted, marker.sign.x + 56, marker.sign.y - 11, `SVETA · ${marker.milestoneId}`, "#d9a13a");
    }
    for (const o of art.sceneOverlays(world, scene, app.t)) art.paintOverlay(shifted, o, app.t);
    for (const bubble of app.bubbles) {
      const a = app.actors.get(bubble.actorId);
      if (a) {
        bubble.x = a.x;
        bubble.y = a.y - (art.ROBOT_COLOR[a.robot] ? robotHeight(a.robot) : 20) - (a.name ? 11 : 2);
      }
      if (bubble.x == null) continue;
      art.paintBubble(shifted, Math.round(bubble.x), Math.round(bubble.y), bubble.text, bubble.color);
    }
    art.paintHud(ui, { title: hudTitle(), demo: app.mode === "demo", waiting: scene.waiting.length, near: app.dialogue ? null : targetLabel(target), view: 3, connection: app.connection, t: app.t });
  } else if (app.view === 1) {
    const dots = [...app.actors.values()].filter((a) => a.alpha > 0).map((a) => ({ x: a.x, y: a.y - 8, color: art.ROBOT_COLOR[a.robot] }));
    const pings = scene.alerts.map((a) => ({ x: a.x, y: a.y + 14 }));
    art.paintMapView(ui, world, { demo: app.mode === "demo", statuses, progress: progressByMilestone, dots, pings, player: app.player, cursor: app.mapCursor, title: hudTitle(), monumentSegments: scene.monumentSegments, t: app.t });
  } else {
    const robots = [...app.actors.values()].filter((a) => a.taskId && a.alpha > 0).map((a) => ({ taskId: a.taskId, robot: a.robot, name: a.name }));
    const yard = world.yards[app.yardCursor];
    art.paintYardView(ui, world, app.yardCursor, { demo: app.mode === "demo", statuses, robots, cursor: app.laneCursor, progress: yard ? progressByMilestone.get(yard.milestoneId) : null, t: app.t });
  }
  if (app.dialogue) art.paintDialogue(ui, app.dialogue, app.t, dialogueIcon());
  uiCtx.putImageData(uiImage, 0, 0);
  ctx.drawImage(uiCanvas, 0, 0);
}

const robotHeight = (key) => ({ mira: 30, bram: 21, toma: 21, nixie: 23, mendel: 22 })[key] ?? 21;

function hudTitle() {
  const plan = app.real?.plan;
  if (!plan) return "No plan yet";
  return `${plan.title}${plan.status ? ` · ${plan.status}` : ""}`;
}

// The small picture in the dialogue box for a building or a lot.
function dialogueIcon() {
  const d = app.dialogue;
  if (!d || d.robot) return null;
  const target = d.target;
  return (s, x, y) => {
    const clip = { x: 0, y: 0, w: 32, h: 32 };
    if (target.type === "lot") {
      const look = { taskId: target.taskId, status: displayStatus(findTask(shown(), target.taskId)?.task), kind: findTask(shown(), target.taskId)?.task?.kind };
      art.paintLot(art.offsetSurface(s, x - 8, y - 4, { x: 8, y: 4, w: 32, h: 32 }), 0, 0, look, app.t);
      return;
    }
    const thing = app.world.things.find((t) => t.id === target.id);
    if (!thing) return;
    const k = Math.max(thing.w, thing.h) > 32 ? 2 : 1;
    const scaled = { px: (px, py, c) => { if (px % k === 0 && py % k === 0) s.px(x + px / k + Math.round((32 - thing.w / k) / 2), y + py / k + Math.round((32 - thing.h / k) / 2), c); }, rect: (rx, ry, rw, rh, c) => { for (let yy = ry; yy < ry + rh; yy += 1) for (let xx = rx; xx < rx + rw; xx += 1) scaled.px(xx, yy, c); } };
    art.paintThing(art.offsetSurface(scaled, 0, 0, { x: 0, y: 0, w: thing.w, h: thing.h }), thing.kind, 0, 0, thing.state, 0, { ...thing.extra, ink: "#f6e6c8" });
    void clip;
  };
}

// ---------------------------------------------------------------- the panel

function renderPanel(force = false) {
  if (el.panel.hidden && !force) return;
  const real = app.real;
  const state = shown();
  const plan = real?.plan;
  el.planLine.textContent = plan ? `${plan.title}${plan.status ? ` · ${plan.status}` : ""}` : "No docs/plan/PLAN.md";
  el.connection.textContent = app.connection === "error" ? "Server not reachable, retrying" : app.connection === "ok" ? `Repo read ${new Date().toLocaleTimeString()}` : "Connecting…";
  const waiting = waitingForYou(real, app.model);
  el.waiting.replaceChildren(
    ...(waiting.length
      ? waiting.map((w) => {
          const li = document.createElement("li");
          li.append(`${w.text} `);
          const code = document.createElement("code");
          code.textContent = w.command;
          li.append(code);
          return li;
        })
      : [Object.assign(document.createElement("li"), { textContent: "Nothing waits for you." })]),
  );
  const next = nextCommand(real, app.model);
  el.next.textContent = `Next: ${next.command}. ${next.why}`;
  const names = crewNames(state?.inFlight);
  const rows = (state?.inFlight ?? []).map((e) => {
    const robot = ROBOT_BY_ROLE[e.role];
    const li = document.createElement("li");
    const sw = document.createElement("span");
    sw.className = "swatch";
    sw.style.background = robot ? art.ROBOT_COLOR[robot] : "#DDD6FE";
    const words = { implementer: "building", verifier: "checking", reworker: "mending", landing: "verified, waiting to land", blocked: "blocked in its copy" }[e.role] ?? e.role;
    li.append(sw, `${robot ? `${names.get(e.taskId) ?? CREW[robot].name} · ` : ""}${e.taskId} · ${words} · ${e.branch}`);
    return li;
  });
  for (const m of state?.milestones ?? []) if (m.qa?.state === "working") {
    const li = document.createElement("li");
    li.textContent = `Vida · ${m.id} · walking it like real people · ${app.mode === "demo" ? "simulated" : `.evidence/${m.qa.runId}/${m.id}/qa/`}`;
    rows.push(li);
  }
  if (state?.sim?.check?.state === "working") {
    const li = document.createElement("li");
    li.textContent = `Toma · ${state.sim.milestoneId} · the milestone check (simulated)`;
    rows.push(li);
  }
  el.inFlight.replaceChildren(...(rows.length ? rows : [Object.assign(document.createElement("li"), { textContent: app.mode === "demo" ? "Nothing in flight in the simulation right now." : "Nothing in flight. No task has its own copy, and .evidence/agents.json lists nobody." })]));
  const warnings = [...(real?.warnings ?? []), ...(app.docs?.warnings ?? [])];
  el.warningsSummary.textContent = `Parser warnings (${warnings.length || "none"})`;
  el.warnings.replaceChildren(...warnings.map((w) => Object.assign(document.createElement("li"), { textContent: w })));
}

// ---------------------------------------------------------------- arrival, calls, scripts

function arrive() {
  const world = app.world;
  if (!world || !app.player) return;
  teleport(world.spawn.x, world.spawn.y);
  if (app.greeted) return;
  app.greeted = true;
  const waiting = waitingForYou(app.real, app.model);
  const owner = app.playerInfo?.name ?? "friend";
  const text = !app.real?.plan ? line("mira", "welcome-empty", { owner }) : waiting.length ? line("mira", "welcome-waiting", { owner, count: `${waiting.length} thing${waiting.length === 1 ? "" : "s"}` }) : line("mira", "welcome", { owner });
  setTimeout(() => say("mira", text), app.reduced ? 0 : 700);
}

function checkCalls() {
  const p = app.player;
  if (!p || app.dialogue) return;
  const waiting = waitingForYou(app.real, app.model);
  if (!waiting.length) return;
  const owner = app.playerInfo?.name ?? "friend";
  for (const a of app.actors.values()) {
    if (a.state === "leave") continue;
    let entry = null;
    if (a.robot === "mira") entry = waiting.find((w) => w.who === "mira" || w.who === "checkpoint" || w.who.startsWith("yardsign:"));
    else if (a.robot === "nixie") entry = waiting.find((w) => w.who === "nixie");
    else if (a.taskId) entry = waiting.find((w) => w.who === `lot:${a.taskId}`);
    if (!entry) continue;
    const key = `${a.robot}:${entry.id}`;
    if (app.called.has(key) || Math.hypot(a.x - p.x, a.y - p.y) > CALL_DISTANCE) continue;
    app.called.add(key);
    if (a.robot === "mira") app.called.add(...waiting.map((w) => `mira:${w.id}`));
    const text = a.robot === "mira" ? line("mira", "call", { owner, count: `${waiting.length} thing${waiting.length === 1 ? "" : "s"}`, first: "" }) : callLine(a.robot, entry, owner);
    say(a.id, text);
  }
}

// ?autowalk=1: walks the owner from the Gate to Sveta along the road and opens a conversation with him. ?talk=
// opens a conversation at once (mira, bram, a thing ID such as charter, or a task ID); ?at= puts the owner there.
function scriptPoints() {
  const world = app.world;
  const road = world.roads[0];
  const mira = world.stand;
  if (world.empty) return [{ x: world.spawn.x, y: world.spawn.y + 30 }, { x: mira.x, y: world.spawn.y + 30 }, { x: mira.x, y: mira.y + 22 }];
  return [{ x: world.spawn.x, y: road.y + 16 }, { x: mira.x, y: road.y + 16 }, { x: mira.x, y: mira.y + 24 }];
}

function runScript(dt) {
  const s = app.script;
  if (!s) return;
  const p = app.player;
  const point = s.points[s.index];
  s.keys = new Set();
  if (!point) {
    app.script = null;
    s.done?.();
    return;
  }
  if (Math.abs(p.x - point.x) > 2) s.keys.add(p.x < point.x ? "ArrowRight" : "ArrowLeft");
  else if (Math.abs(p.y - point.y) > 2) s.keys.add(p.y < point.y ? "ArrowDown" : "ArrowUp");
  else {
    s.index += 1;
    s.stuckFor = 0;
  }
  s.stuckFor = p.stuck ? (s.stuckFor ?? 0) + dt : 0;
  if (s.stuckFor > 1) s.index += 1;
}

function placeAt(ref) {
  const world = app.world;
  if (!ref || !world) return;
  const lot = findLot(world, ref);
  if (lot) return teleport(lot.lot.x + 24, lot.lot.y + 62);
  const thing = world.things.find((t) => t.id === ref || t.kind === ref);
  if (thing) return teleport(thing.x + Math.floor(thing.w / 2), thing.y + thing.h + 12);
  if (ref === "mira") return teleport(world.stand.x, world.stand.y + 24);
  const dock = world.dock[ref];
  if (dock) teleport(dock.x, dock.y + 24);
}

function talkTo(ref) {
  const world = app.world;
  if (!ref || !world) return;
  if (ref === "mira") return openTalk({ type: "robot", robot: "mira", actorId: "mira" });
  if (CREW[ref]) {
    const actor = [...app.actors.values()].find((a) => a.robot === ref && a.state !== "leave");
    return openTalk({ type: "robot", robot: ref, taskId: actor?.mode === "work" ? actor.taskId : null, name: actor?.name ?? CREW[ref].name, milestoneId: actor?.milestoneId, actorId: actor?.id });
  }
  if (findLot(world, ref)) return openTalk({ type: "lot", taskId: ref });
  const thing = world.things.find((t) => t.id === ref || t.kind === ref);
  if (thing) openTalk({ type: "thing", id: thing.id });
}

function afterFirstLoad() {
  setMode(app.mode);
  el.agents.value = String(app.agents);
  const ff = Number(params.get("ff")) || 0;
  if (app.sim && ff > 0) {
    for (let i = 0; i < ff * 10; i += 1) app.sim.step(0.1);
    app.firstSync = true;
  }
  const stored = loadPlayer();
  const asked = params.get("player");
  if (asked) usePlayer({ name: asked.slice(0, 24), look: defaultLook(asked) });
  else if (stored) usePlayer(stored);
  else if (params.has("autowalk") || params.has("talk") || params.has("nocard")) usePlayer({ name: "Owner", look: defaultLook("Owner") });
  else {
    usePlayer({ name: "friend", look: defaultLook("friend") });
    openCard();
  }
  if (params.get("view")) setView(Number(params.get("view")) || 3);
  if (params.get("panel")) el.panel.hidden = false;
  if (!app.cardOpen) arrive();
  if (params.get("at")) placeAt(params.get("at"));
  if (params.has("autowalk")) app.script = { points: scriptPoints(), index: 0, keys: new Set(), done: () => talkTo("mira") };
  else if (params.get("talk")) setTimeout(() => talkTo(params.get("talk")), 300);
  renderPanel(true);
}

// ---------------------------------------------------------------- the loop

function fit() {
  const scale = Math.max(1, Math.floor(Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h)));
  canvas.style.width = `${VIEW.w * scale}px`;
  canvas.style.height = `${VIEW.h * scale}px`;
}
window.addEventListener("resize", fit);
fit();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  app.t += dt;
  if (app.world) {
    if (app.sim) handleSimEvents(app.sim.step(dt * app.speed));
    if (app.mirAt && app.t >= app.mirAt) {
      say("mira", line("mira", "clean", {}));
      app.mirAt = null;
    }
    runScript(dt);
    if (!app.dialogue && !app.cardOpen && app.view === 3) movePlayer(dt);
    syncActors(dt);
    app.fx = app.fx.filter((f) => app.t - f.born < (f.life ?? 1));
    app.bubbles = app.bubbles.filter((b) => app.t - b.born < TALK.seconds);
    if (app.dialogue && app.dialogue.typed !== Infinity) app.dialogue.typed += dt * 70;
    checkCalls();
    updateCamera(dt);
    const target = app.view === 3 && !app.dialogue ? nearestTarget() : app.dialogue?.target ?? null;
    render(target);
    if (now - app.lastPanel > 500) {
      app.lastPanel = now;
      renderPanel();
    }
  }
  requestAnimationFrame(frame);
}

window.loxperWorld = {
  app,
  setView,
  setMode,
  talkTo,
  placeAt,
  openTalk,
  state: () => shown(),
  bubbles: () => app.bubbles.map((b) => ({ who: app.actors.get(b.actorId)?.name ?? b.actorId, text: b.text })),
};

canvas.focus();
await pollDocs();
await pollState();
setInterval(pollState, POLL_STATE_MS);
setInterval(pollDocs, POLL_DOCS_MS);
requestAnimationFrame(frame);
