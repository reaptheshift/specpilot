// The plan-view world's pure modules: the sprites, the painting, the map, the Demo and the crew's lines.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const PV = join(import.meta.dirname, "..", "packs", "core", "files", ".claude", "tooling", "plan-view");
const { ROBOTS, PLAYER } = await import(join(PV, "world-sprites.js"));
const art = await import(join(PV, "world-art.js"));
const model = await import(join(PV, "world-model.js"));
const { createSim } = await import(join(PV, "world-sim.js"));
const voice = await import(join(PV, "world-voice.js"));
const { buildOverviewModel } = await import(join(PV, "overview-model.js"));
const { buildState } = await import(join(PV, "server.mjs"));

const EXAMPLE = join(PV, "example");
const exampleState = await buildState(EXAMPLE, { example: true });
const clone = (value) => JSON.parse(JSON.stringify(value));

function exampleDocs() {
  const files = {};
  for (const rel of ["docs/plan/PLAN.md", "docs/plan/PREREQUISITES.md", "docs/discovery/foundation.md", "docs/constitution/PRD.md", "docs/constitution/Tech.md", "docs/constitution/DB.md"]) {
    const path = join(EXAMPLE, rel);
    files[rel] = existsSync(path) ? readFileSync(path, "utf8") : null;
  }
  for (const dir of readdirSync(join(EXAMPLE, "docs", "plan")).filter((d) => /^M\d+/.test(d)).sort()) {
    const path = join(EXAMPLE, "docs", "plan", dir, "MILESTONE.md");
    files[`docs/plan/${dir}/MILESTONE.md`] = existsSync(path) ? readFileSync(path, "utf8") : null;
  }
  return buildOverviewModel(files);
}
const docsModel = exampleDocs();

// A live-like state: copies in flight, a shared-checkout entry, QA working, a blocked task.
function liveState() {
  const state = clone(exampleState);
  state.example = false;
  const m01 = state.milestones[0];
  const set = (id, patch) => Object.assign(m01.tasks.find((t) => t.id === id), patch);
  set("T001", { status: "DONE" });
  set("T002", { status: "TODO", inFlight: { branch: "shared checkout", worktreePath: null, role: "implementer" } });
  set("T003", { status: "TODO", inFlight: { branch: "shared checkout", worktreePath: null, role: "implementer" } });
  set("T004", { status: "REVIEW", inFlight: { branch: "task/T004", worktreePath: "/x/T004", role: "verifier" } });
  set("T005", { status: "BLOCKED" });
  set("T006", { status: "QA", inFlight: { branch: "task/T006", worktreePath: "/x/T006", role: "landing" }, qaFindings: true });
  state.inFlight = [
    { taskId: "T004", branch: "task/T004", worktreePath: "/x/T004", copyStatus: "REVIEW", role: "verifier", milestone: "M01" },
    { taskId: "T006", branch: "task/T006", worktreePath: "/x/T006", copyStatus: "QA", role: "landing", milestone: "M01" },
    { taskId: "T002", branch: "shared checkout", worktreePath: null, copyStatus: null, role: "implementer", milestone: "M01" },
    { taskId: "T003", branch: "shared checkout", worktreePath: null, copyStatus: null, role: "implementer", milestone: "M01" },
  ];
  m01.qa = { state: "working", runId: "2026-12-21T2100-T001" };
  return state;
}

// ---------------------------------------------------------------- world-sprites

test("every frame of a robot has the robot's size and uses only its colours", () => {
  for (const [key, robot] of Object.entries(ROBOTS)) {
    assert.equal(robot.colors.k, "#16121f", `${key}: k is the outline colour`);
    for (const frame of ["rest", "tap", "blink", "talk", "sip", "work", "work2"]) assert.ok(robot.frames[frame], `${key} has ${frame}`);
    for (const [name, rows] of Object.entries(robot.frames)) {
      assert.equal(rows.length, robot.h, `${key}.${name} height`);
      for (const row of rows) {
        assert.equal(row.length, robot.w, `${key}.${name} width`);
        for (const ch of row) assert.ok(ch === "." || robot.colors[ch], `${key}.${name}: "${ch}" has a colour`);
      }
    }
  }
  for (const [dir, frames] of Object.entries(PLAYER.frames))
    for (const rows of frames) {
      assert.equal(rows.length, PLAYER.h, `player ${dir}`);
      for (const row of rows) {
        assert.equal(row.length, PLAYER.w);
        for (const ch of row) assert.ok(ch === "." || ch === "k" || PLAYER.slotKeys[ch], `player ${dir}: "${ch}"`);
      }
    }
});

test("each robot's rest frame is the README picture's robot, pixel for pixel", (t) => {
  const svgPath = join(import.meta.dirname, "..", "assets", "campfire.svg");
  if (!existsSync(svgPath)) return t.skip("assets/campfire.svg is not there");
  const svg = readFileSync(svgPath, "utf8");
  const hiddenAtRest = /^(bl|ant|ring|ltalk|rmid|rsip|st)(_|$)/;
  for (const [key, robot] of Object.entries(ROBOTS)) {
    const [ox, oy] = robot.source.origin;
    const translate = { mira: "144,76", bram: "50,122", toma: "192,122", nixie: "96,118", mendel: "238,120" }[key];
    const start = svg.indexOf(`<g transform="translate(${translate}) scale(2)">`);
    assert.ok(start >= 0, `${key}'s group is in the picture`);
    const pixels = new Map();
    const stack = [];
    let depth = 0;
    const tag = /<(\/?)(g|path|rect)\b([^>]*?)(\/?)>/g;
    tag.lastIndex = start;
    for (let m = tag.exec(svg); m; m = tag.exec(svg)) {
      const [, close, name, attrs, self] = m;
      if (name === "g" && close) {
        stack.pop();
        depth -= 1;
        if (depth === 0) break;
        continue;
      }
      if (name === "g") {
        const cls = /class="([^"]+)"/.exec(attrs)?.[1] ?? "";
        stack.push(hiddenAtRest.test(cls));
        depth += 1;
        continue;
      }
      if (stack.some(Boolean) || close) continue;
      const fill = /fill="([^"]+)"/.exec(attrs)[1];
      if (name === "path") {
        for (const [, x, y, w, h] of /d="([^"]+)"/.exec(attrs)[1].matchAll(/M(-?\d+) (-?\d+)h(\d+)v(\d+)h-\d+z/g))
          for (let yy = +y; yy < +y + +h; yy += 1) for (let xx = +x; xx < +x + +w; xx += 1) pixels.set(`${xx},${yy}`, fill);
      } else {
        const n = (a) => Number(new RegExp(`\\b${a}="(-?\\d+)"`).exec(attrs)[1]);
        for (let yy = n("y"); yy < n("y") + n("height"); yy += 1) for (let xx = n("x"); xx < n("x") + n("width"); xx += 1) pixels.set(`${xx},${yy}`, fill);
      }
      void self;
    }
    const drawn = new Map();
    robot.frames.rest.forEach((row, ry) => [...row].forEach((ch, rx) => ch !== "." && drawn.set(`${rx + ox},${ry + oy}`, robot.colors[ch])));
    assert.deepEqual([...drawn].sort(), [...pixels].sort(), `${key}'s rest frame matches the picture`);
  }
});

// ---------------------------------------------------------------- world-art

test("gridSurface paints, blends and exports PNG and SVG", () => {
  const s = art.gridSurface(4, 3);
  s.rect(0, 0, 4, 3, "#16121f");
  s.px(1, 1, "#ffffff");
  s.px(2, 1, "#ff000080");
  assert.equal(s.get(1, 1), "#ffffff");
  assert.equal(s.get(0, 0), "#16121f");
  assert.notEqual(s.get(2, 1), "#16121f");
  s.px(-1, 9, "#ffffff"); // off the surface: ignored
  const png = s.toPNG(2);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const view = new DataView(png.buffer, png.byteOffset);
  assert.equal(view.getUint32(16), 8);
  assert.equal(view.getUint32(20), 6);
  assert.match(s.toSvg({ scale: 3 }), /^<svg [^>]*width="12" height="9"/);
});

test("the pixel fonts draw every printable character and wrap on words", () => {
  for (let c = 32; c < 127; c += 1) {
    const ch = String.fromCharCode(c);
    assert.ok(art.textWidth(ch, "5x7") > 0 || ch === " ", `5x7 has ${JSON.stringify(ch)}`);
  }
  const s = art.gridSurface(200, 60);
  const one = art.text(s, "Rade 2, T004 is yours.", 0, 0, "#ffffff");
  assert.equal(one.lines, 1);
  assert.equal(one.w, art.textWidth("Rade 2, T004 is yours."));
  const wrapped = art.text(s, "Vida, M01 is built. Go break it.", 0, 0, "#ffffff", { maxWidth: 80 });
  assert.ok(wrapped.lines > 1);
  assert.ok(wrapped.w <= 80);
  assert.ok(art.textWidth("T004", "3x5") < art.textWidth("T004", "5x7"));
});

test("lots, things and the big build paint for every status and state", () => {
  const s = art.gridSurface(400, 200);
  for (const status of art.STATUS_ORDER) art.paintLot(s, 0, 0, { taskId: "T004", status, kind: "piece", progress: 0.5, inFlight: true, landing: true, finding: true }, 1);
  for (const kind of ["gate", "stand", "plantable", "charter", "works", "vault", "cornerstone", "checkpoint", "board", "depot", "dock", "yardsign", "lanesign", "pad"]) {
    const size = art.thingSize(kind);
    assert.ok(size.w > 0 && size.h > 0, kind);
    for (const state of [null, "built", "staked", "draft", "approved", "waiting", "ticked", 3]) art.paintThing(s, kind, 10, 10, state, 0.5, { id: "M01" });
  }
  for (const kind of Object.keys(art.MONUMENTS)) {
    const order = art.monumentOrder(kind);
    const mask = art.MONUMENTS[kind].mask;
    assert.equal(order.length, mask.join("").split("#").length - 1, `${kind}: every filled pixel is in the build order`);
    assert.ok(order[0][1] >= order[order.length - 1][1], `${kind}: the build starts at the bottom`);
    art.paintMonument(s, kind, 0, 0, [{ from: 0, to: Math.floor(order.length / 2), status: "DONE" }], 1);
  }
  assert.equal(art.monumentFor(5), "hut");
  assert.equal(art.monumentFor(12), "house");
  assert.equal(art.monumentFor(14), "rover");
  assert.equal(art.monumentFor(40), "rocket");
  assert.equal(art.monumentFor(41), "robot");
  assert.equal(art.monumentFor(3, "rocket"), "rocket");
});

test("a task's part is the 3D page's pick for its ID", () => {
  const picks = ["T001", "T002", "T003", "T004", "T005", "T006", "T007", "T008", "T009", "T010", "T011", "T012", "T013", "T014"].map((id) => art.shapeFor({ id, kind: ["T001", "T011"].includes(id) ? "schema" : "piece" }));
  assert.deepEqual(picks, ["discstack", "gear", "gear", "gem", "knot", "arch", "gear", "pyramid", "crystals", "gem", "discstack", "twist", "twist", "pyramid"]);
});

test("the whole example world renders to a PNG", () => {
  const world = model.buildWorld(exampleState, docsModel);
  const s = art.gridSurface(world.w, world.h);
  art.renderScene(s, world, { lots: new Map(), actors: [{ robot: "bram", frame: "work", x: 100, y: 300, name: "Rade 2", tool: "hammer" }], player: { look: null, dir: "down", step: 0, x: world.spawn.x, y: world.spawn.y }, bubbles: [{ x: 100, y: 270, text: "Rade 2, T004 is yours.", color: "#d9a13a" }] }, 1);
  assert.ok(s.toPNG().length > 1000);
  const view = art.gridSurface(art.VIEW.w, art.VIEW.h);
  art.paintMapView(view, world, { statuses: new Map(), progress: new Map(), cursor: 0, demo: true, t: 0 });
  art.paintYardView(view, world, 0, { statuses: new Map(), cursor: 0, t: 0 });
  art.paintHud(view, { title: "Team board", demo: true, waiting: 4, near: "T004", view: 3 });
});

// ---------------------------------------------------------------- world-model

test("the example plan becomes three yards, an archive and a rover", () => {
  const world = model.buildWorld(exampleState, docsModel);
  assert.equal(world.biome, "neon");
  assert.equal(world.yards.length, 3);
  const [m01, m02, m03] = world.yards;
  assert.equal(m01.lots.length, 14);
  assert.equal(m01.waves, 5);
  assert.equal(m01.lanes.length, 4);
  assert.ok(m02.staked && m03.staked);
  for (const kind of ["charter", "works", "vault", "cornerstone"]) assert.equal(world.things.find((t) => t.kind === kind).state, "built", kind);
  assert.equal(world.monument.kind, "rover");
  assert.equal(world.monument.bands.length, 3);
  assert.equal(world.monument.bands[0].segments.length, 14);
  assert.equal(world.monument.bands[0].from, 0);
  // lots never overlap, and the owner arrives on open ground
  const lots = m01.lots;
  for (const a of lots) for (const b of lots) if (a !== b) assert.ok(Math.abs(a.x - b.x) >= 48 || Math.abs(a.y - b.y) >= 48, `${a.taskId} and ${b.taskId} overlap`);
  const tile = (x, y) => world.solid[Math.floor(y / model.TILE) * world.tilesW + Math.floor(x / model.TILE)];
  assert.equal(tile(world.spawn.x, world.spawn.y - 1), 0);
  assert.deepEqual(model.buildWorld(exampleState, docsModel), world, "deterministic");
  assert.equal(model.buildWorld(exampleState, docsModel, { biome: "snow" }).biome, "snow");
  assert.equal(model.buildWorld(exampleState, docsModel, { build: "robot" }).monument.kind, "robot");
});

test("no plan is an empty field with the Gate and Sveta, who names /plan-project", () => {
  for (const state of [{ plan: null, milestones: [], inFlight: [] }, null, {}]) {
    const world = model.buildWorld(state, null);
    assert.ok(world.empty);
    assert.deepEqual(world.things.map((t) => t.kind).sort(), ["gate", "stand"]);
    assert.equal(world.yards.length, 0);
    assert.equal(world.monument, null);
    assert.equal(model.nextCommand(state, null).command, "/plan-project");
    const talk = voice.conversation({ type: "robot", robot: "mira" }, world, state, null, { name: "Ana" });
    assert.match(talk.lines.join(" "), /Ana/);
    assert.match(talk.lines.join(" "), /\/plan-project/);
  }
});

test("missing parts never throw", () => {
  const odd = { plan: { title: "X" }, milestones: [{ id: "M01" }, { id: "M02", tasks: [{ id: "T001" }], objectives: null }], inFlight: [{ taskId: "T999", role: "implementer" }, {}] };
  const world = model.buildWorld(odd, { prerequisites: null });
  assert.equal(world.yards.length, 2);
  model.waitingForYou(odd, null);
  model.nextCommand(odd, {});
  for (const thing of world.things) voice.conversation({ type: "thing", id: thing.id }, world, odd, null, {});
  voice.conversation({ type: "lot", taskId: "T001" }, world, odd, null, {});
});

test("robots of one kind at work at once carry numbers, in task-ID order", () => {
  assert.deepEqual([...model.crewNames([{ taskId: "T004", role: "implementer" }])], [["T004", "Rade"]]);
  const names = model.crewNames([
    { taskId: "T006", role: "implementer" },
    { taskId: "T004", role: "implementer" },
    { taskId: "T005", role: "verifier" },
    { taskId: "T010", role: "implementer" },
    { taskId: "T007", role: "landing" },
  ]);
  assert.equal(names.get("T004"), "Rade 1");
  assert.equal(names.get("T006"), "Rade 2");
  assert.equal(names.get("T010"), "Rade 3");
  assert.equal(names.get("T005"), "Toma");
  assert.equal(names.has("T007"), false);
});

test("what waits for the owner comes from the files, in the workflow's order", () => {
  const waiting = model.waitingForYou(exampleState, docsModel);
  assert.ok(waiting.every((w) => w.kind === "prerequisite"));
  assert.equal(waiting.length, docsModel.prerequisites.total - docsModel.prerequisites.provided);
  assert.equal(model.nextCommand(exampleState, docsModel).command, "/plan-project");
  assert.equal(model.nextCommand(exampleState, null).command, "/autopilot M01");
  const live = liveState();
  const kinds = model.waitingForYou(live, docsModel).map((w) => w.kind);
  assert.ok(kinds.includes("blocked"));
  assert.equal(model.nextCommand(live, docsModel).command, "/plan-status");
  const draft = clone(exampleState);
  draft.plan.status = "Draft";
  assert.equal(model.waitingForYou(draft, null)[0].kind, "approve");
  const tour = clone(exampleState);
  for (const task of tour.milestones[0].tasks) task.status = "QA";
  assert.ok(model.waitingForYou(tour, null).some((w) => w.kind === "tour" && w.command === "/qa M01"));
  assert.equal(model.nextCommand(tour, null).command, "/qa M01");
});

// ---------------------------------------------------------------- world-sim

const ALLOWED_EVENTS = new Set(["phase", "summon", "arrive", "built", "verdict-pass", "verdict-fail", "rework-done", "landed", "check-start", "check-look", "check-done", "qa-start", "qa-try", "qa-find", "qa-done", "restart"]);

function runSim(seconds, options) {
  const sim = createSim(exampleState, options);
  const events = [];
  let maxActive = 0;
  let schemaOverlap = false;
  for (let i = 0; i < seconds * 10; i += 1) {
    events.push(...sim.step(0.1));
    const m01 = sim.state.milestones[0];
    const active = sim.state.inFlight.filter((e) => ["implementer", "verifier", "reworker"].includes(e.role)).length;
    maxActive = Math.max(maxActive, active);
    const schemaBusy = sim.state.inFlight.filter((e) => m01.tasks.find((t) => t.id === e.taskId)?.schemaChange).length;
    if (schemaBusy > 1) schemaOverlap = true;
  }
  return { sim, events, maxActive, schemaOverlap };
}

test("the Demo follows the 3D page's rules and loops", () => {
  const { sim, events, maxActive, schemaOverlap } = runSim(500, { agents: 10, seed: 7 });
  for (const e of events) assert.ok(ALLOWED_EVENTS.has(e.type), e.type);
  const count = (type) => events.filter((e) => e.type === type).length;
  assert.ok(count("restart") >= 1, "a run ends and starts over");
  assert.equal(count("qa-find"), count("qa-start"), "one QA finding per milestone check");
  assert.ok(count("check-start") >= 1);
  assert.ok(maxActive <= 10 && maxActive >= 2, `agents at once: ${maxActive}`);
  assert.equal(schemaOverlap, false, "one schema task at a time");
  for (const task of sim.state.milestones[0].tasks) assert.ok(["TODO", "REVIEW", "REWORK", "QA", "DONE"].includes(task.status));
  assert.equal(exampleState.milestones[0].tasks[0].status, "TODO", "the input state is not touched");
  // every summon names its robot, and two Brams at once are numbered
  const summons = events.filter((e) => e.type === "summon");
  assert.ok(summons.every((e) => e.name));
  assert.ok(summons.some((e) => /^Rade \d+$/.test(e.name)));
});

test("the Demo is repeatable for a seed and respects the agent limit", () => {
  const a = runSim(60, { agents: 2, seed: 3 });
  const b = runSim(60, { agents: 2, seed: 3 });
  assert.deepEqual(a.events, b.events);
  assert.ok(a.maxActive <= 2);
  const sim = createSim(exampleState, { agents: 1, seed: 1 });
  sim.setAgents(4);
  for (let i = 0; i < 200; i += 1) sim.step(0.1);
  assert.ok(sim.state.inFlight.length <= 6);
  assert.ok(sim.state.sim.tasks.T001);
});

test("a dependency is met only when the task it names is built and committed", () => {
  const sim = createSim(exampleState, { agents: 30, seed: 5 });
  const m01 = sim.state.milestones[0];
  const deps = new Map(m01.tasks.map((t) => [t.id, m01.edges.filter((e) => e.to === t.id).map((e) => e.from)]));
  for (let i = 0; i < 3000; i += 1) {
    const events = sim.step(0.1);
    for (const e of events) if (e.type === "phase" && e.phase === "BUILDING")
      for (const dep of deps.get(e.taskId)) assert.ok(["COMMITTED", "QA", "DONE"].includes(sim.state.sim.tasks[dep].phase), `${e.taskId} started before ${dep}`);
  }
});

// ---------------------------------------------------------------- world-voice

test("the crew's lines keep the crew's rules", () => {
  assert.equal(voice.roleToRobot("implementer"), "bram");
  assert.equal(voice.roleToRobot("verifier"), "toma");
  assert.equal(voice.roleToRobot("reworker"), "mendel");
  assert.equal(voice.roleToRobot("qa"), "nixie");
  assert.equal(voice.roleToRobot("orchestrator"), "mira");
  // only Sveta says "you" to the owner
  for (const [who, table] of Object.entries(voice.LINES)) {
    if (who === "mira") continue;
    for (const [situation, variants] of Object.entries(table)) for (const v of variants) assert.doesNotMatch(v, /\byou\b/i, `${who}.${situation}: ${v}`);
  }
  assert.equal(voice.summonLine("bram", { name: "Rade 2", task: "T004" }), "Rade 2, T004 is yours.");
  assert.equal(voice.summonLine("toma", { name: "Toma", task: "T003" }), "Toma, T003.");
  assert.equal(voice.summonLine("mendel", { name: "Spasa 3", task: "T007" }), "Spasa 3, T007 is back.");
  assert.equal(voice.summonLine("nixie", { name: "Vida", m: "M01" }), "Vida, M01 is built. Go break it.");
  // the fixed words, with the ID and the status in the first 40 characters
  const shown = [
    voice.line("bram", "built", { task: "T004" }),
    voice.line("bram", "blocked", { task: "T014" }),
    voice.line("toma", "verdict-pass", { task: "T004" }),
    voice.line("toma", "verdict-fail", { task: "T007", demo: true, k: 3 }),
    voice.line("mendel", "mended", { task: "T007" }),
    voice.line("nixie", "found", { task: "T009" }),
    voice.line("nixie", "qa-done", { m: "M02" }),
  ];
  assert.match(shown[0], /^Built\. T004/);
  assert.match(shown[1], /^Stuck\. T014/);
  assert.match(shown[2], /^T004: seen/);
  assert.match(shown[3], /^T007: AC3 seen failing/);
  assert.match(shown[4], /^T007: mended/);
  assert.match(shown[5], /T009/);
  assert.match(shown[6], /Boring\. Good boring\./);
  for (const text of shown) assert.ok(/[TM]\d{2,}/.test(text.slice(0, 40)), `ID in the first 40: ${text}`);
  assert.equal(voice.line("toma", "idle", { seed: "x" }), voice.line("toma", "idle", { seed: "x" }), "deterministic");
  assert.equal(voice.line("mira", "clean", {}), "Mir.");
});

test("every robot, building and lot can be talked to, and every talk ends with Ask in Claude Code", () => {
  const live = liveState();
  const world = model.buildWorld(live, docsModel);
  const targets = [
    { type: "robot", robot: "mira" },
    { type: "robot", robot: "mira", topic: "waiting" },
    { type: "robot", robot: "mira", topic: "crew" },
    { type: "robot", robot: "bram", taskId: "T002", name: "Rade 1" },
    { type: "robot", robot: "bram", taskId: "T002", topic: "needs" },
    { type: "robot", robot: "toma", taskId: "T004", topic: "waits" },
    { type: "robot", robot: "mendel" },
    { type: "robot", robot: "nixie", milestoneId: "M01" },
    { type: "robot", robot: "toma", topic: "who" },
    { type: "lot", taskId: "T005" },
    ...world.things.map((t) => ({ type: "thing", id: t.id })),
  ];
  for (const target of targets) {
    const talk = voice.conversation(target, world, live, docsModel, { name: "Ana" }, { realState: live });
    assert.ok(talk.lines.length && talk.lines.every((l) => l.length > 0), JSON.stringify(target));
    assert.ok(talk.lines.every((l) => l.length <= 200), `${JSON.stringify(target)}: a page fits the box`);
    const labels = talk.options.map((o) => o.label);
    assert.deepEqual(labels.slice(-2), ["Ask in Claude Code", "Bye"]);
    const ask = talk.options.find((o) => o.action === "ask");
    assert.ok(ask.prompt && /can't hear Claude Code/.test(ask.note));
  }
  const blocked = voice.conversation({ type: "lot", taskId: "T005" }, world, live, docsModel, {});
  assert.equal(blocked.options.find((o) => o.action === "ask").prompt, "Explain why T005 is blocked and what I need to do");
  const mira = voice.conversation({ type: "robot", robot: "mira" }, world, live, docsModel, { name: "Ana" });
  assert.match(mira.lines[0], /^Welcome, Ana\. \d+ things need you\./);
});

test("the world's files never name the product's old name", () => {
  for (const file of readdirSync(PV).filter((f) => f.startsWith("world"))) assert.doesNotMatch(readFileSync(join(PV, file), "utf8"), /specpilot/i, file);
});
