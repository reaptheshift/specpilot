// Loxper world: what the crew says. Pure. Every line is a template filled from real state; the voices follow the crew
// skill (.claude/skills/crew/SKILL.md): facts first, the fixed words per outcome, the ID and the status in the first
// 40 characters of anything shown over a robot's head, no jokes on bad news, and only Sveta says "you" to the owner.
// All the wording is in LINES below, one table, so it can be edited in one place.

import { ROBOT_BY_ROLE, waitingForYou, nextCommand, displayStatus, findLot, findTask, progressOf, milestoneStage } from "./world-model.js";
import { STATUS_LABEL, hashString, portrait as robotPortrait } from "./world-art.js";

export const CREW = {
  mira: { name: "Sveta", role: "orchestrator", color: "#d9a13a", job: "plans with you, decides who goes next, keeps everyone apart and tells you the truth in the right order", bio: ["Sveta, the orchestrator. I never build and I never judge: a pass is not mine to give.", "I decide who goes next and keep everyone out of each other's way. Mir means peace: a floor where everyone knows what's theirs."] },
  bram: { name: "Rade", role: "implementer", color: "#ff9a1a", job: "builds one task exactly as it is written", bio: ["Rade. Implementer. I build what the task says, not what was meant.", "Test fails first, then I build. Then the checks. Then I say built."] },
  toma: { name: "Toma", role: "verifier", color: "#1f8f80", job: "judges with evidence, a task or a whole milestone", bio: ["Toma. Verifier. Neverni Toma: doubting Toma.", "I believe evidence I can open. Not a sentence, whoever wrote it. A pass from me is worth something because I never give one away."] },
  nixie: { name: "Vida", role: "qa", color: "#8b55c9", job: "uses the product like real people and tries to break it", bio: ["Vida! QA. The verifiers check what was promised. I find what nobody wrote down.", "Empty, two spaces, 200 characters, an emoji, back, twice, offline. Every find comes with steps."] },
  mendel: { name: "Spasa", role: "reworker", color: "#e2443f", job: "mends exactly the findings, nothing more", bio: ["Spasa. Reworker. I mend what's on the list and hand it back.", "Only what's on the list. Not a screw more. Whose fault it was is not a question I ask."] },
};

export function roleToRobot(role) {
  return ROBOT_BY_ROLE[role] ?? null;
}

// ---------------------------------------------------------------- the lines

// {placeholders}: name (a robot's name, "Rade 2"), owner, task, title, m (milestone ID), ac, k, n, count, input,
// cmd, why, first, deps, list. Situations: greet, idle, summon, start, working, needs, waits, built, verdict-pass,
// verdict-fail, found, mended, landed, blocked, call, who, bye, plus check-look, check-done, qa-start, qa-try,
// qa-done, clean. A situation's lines are variants; one is picked from the context, the same one each time.
export const LINES = {
  mira: {
    greet: ["{owner}, nothing needs you right now. {why}", "Welcome, {owner}. Nothing needs you right now. {why}"],
    "greet-waiting": ["{owner}, {count} need you. First: {first}", "Welcome, {owner}. {count} need you. First: {first}"],
    welcome: ["Welcome, {owner}. Nothing needs you right now.", "Welcome, {owner}. Nothing needs you yet."],
    "welcome-waiting": ["Welcome, {owner}. {count} need you."],
    "welcome-empty": ["Welcome, {owner}. No plan yet. Next: /plan-project."],
    "greet-empty": ["Welcome, {owner}. No plan yet, so nothing to build. Start with /plan-project and tell me what you want to make."],
    idle: ["{counts}", "{counts} Next: {cmd}."],
    "summon-bram": ["{name}, {task} is yours."],
    "summon-toma": ["{name}, {task}."],
    "summon-mendel": ["{name}, {task} is back."],
    "summon-nixie": ["{name}, {m} is built. Go break it."],
    "summon-check": ["{name}, {m}: the milestone check."],
    landed: ["{task} lands.", "Landing {task}."],
    call: ["{owner}, {count} need you. {first}", "{owner}: {count} need you, at the board."],
    blocked: ["{task} is blocked. Only you can clear it."],
    clean: ["Mir."],
    who: ["{bio}"],
    bye: ["Next: {cmd}.", "Next: {cmd}. I'll be here."],
  },
  bram: {
    greet: ["Rade. Builder.", "Rade. Hammer's ready."],
    idle: ["Hammer's ready. No task in hand.", "I build what it says. Nothing says build yet.", "Waiting for a task. Test first, then the hammer."],
    start: ["{task}: building. {title}", "{task}. On it. {title}"],
    working: ["{task}: building. {title}", "{task}: building. Checks after, then I say built."],
    built: ["Built. {task}.", "Built. {task}, checks green."],
    "built-demo": ["Built. {task}, checks green."],
    blocked: ["Stuck. {task}: needs the owner.", "Stuck. {task}. Can't hammer air."],
    needs: ["{task} needs {deps}.", "{task} needs {deps}. Nothing else."],
    "needs-none": ["{task} needs nothing first. Wave 1."],
    waits: ["{list} wait for {task}."],
    "waits-none": ["Nothing waits for {task}."],
    who: ["{bio}"],
    bye: ["Back to it.", "Next."],
  },
  toma: {
    greet: ["Toma. Show me.", "Toma."],
    idle: ["Not proven until seen.", "Seen or not seen. Nothing in between.", "I'd trust Rade. I'd also check."],
    start: ["{task}: checking.", "{task}: checking. Show me."],
    "start-demo": ["{task}: checking AC1–AC{n}."],
    working: ["{task}: not seen yet. Checking.", "{task}: checking. Evidence, then verdict."],
    "verdict-pass": ["{task}: seen.", "{task}: seen. Passes."],
    "verdict-pass-demo": ["{task}: {n} of {n} seen."],
    "verdict-fail": ["{task}: seen failing.", "{task}: seen failing. Back to the bench."],
    "verdict-fail-demo": ["{task}: AC{k} seen failing."],
    "check-look": ["{task}: looking.", "{task}: checking."],
    "check-done": ["{m}: {n} tasks seen.", "{m}: seen. Milestone checks out."],
    needs: ["{task} needs {deps}."],
    "needs-none": ["{task} needs nothing first."],
    waits: ["{list} wait for {task}."],
    "waits-none": ["Nothing waits for {task}."],
    who: ["{bio}"],
    vapor: ["That's vapor, not proof."],
    bye: ["Seen.", "Back to checking."],
  },
  nixie: {
    greet: ["Vida! What if it's empty?", "Hi! Vida. I poke things."],
    idle: ["What if it's empty? What if it's twice?", "Waiting for a built milestone. Then I poke it.", "A real person will do it on a bus. So I will."],
    "qa-start": ["{m}: walking it like real people.", "{m}: phone size first. Here I go."],
    "qa-try": ["{task}: trying {input}…"],
    working: ["{m}: walking it. Every flow, phone size first.", "{m}: poking {task}. It pokes back."],
    found: ["Found one. {task}.", "{task}: found one."],
    "found-demo": ["Found one. {task}: {title}"],
    "qa-done": ["{m}: 0 findings. Boring. Good boring."],
    "qa-done-found": ["{m}: {n} to fix in the run. Found one."],
    call: ["{m}: built and checked. The owner's tour is next: /qa {m}."],
    who: ["{bio}"],
    bye: ["Sparks, I'm off. More to poke.", "Back to poking."],
  },
  mendel: {
    greet: ["Spasa. Let's have a look.", "Spasa, at the bench."],
    idle: ["Only what's on the list. Not a screw more.", "Bench is clear.", "Mended means the checks pass. Holding is Toma's to say."],
    start: ["{task}: let's have a look.", "{task}: mending."],
    "start-demo": ["{task}: AC{k}, and only AC{k}."],
    "start-qa": ["{task}: the QA finding, and only that."],
    working: ["{task}: mending. Only what's on the list.", "{task}: mending, then back to Toma."],
    mended: ["{task}: mended, checks green.", "{task}: mended. Now it gets looked at."],
    "tools-down": ["{task}: twice mended, twice returned. Tools down."],
    needs: ["{task} needs {deps}."],
    "needs-none": ["{task} needs nothing first."],
    waits: ["{list} wait for {task}."],
    "waits-none": ["Nothing waits for {task}."],
    who: ["{bio}"],
    bye: ["There we are.", "Back to the bench."],
  },
};

const numberWord = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const ACTIVE = new Set(["BUILDING", "REVIEW", "REWORK"]);

function fill(template, ctx) {
  return template.replace(/\{(\w+)\}/g, (_, key) => (ctx[key] == null ? "" : String(ctx[key]))).replace(/\s+([.,:])/g, "$1").replace(/\s{2,}/g, " ").trim();
}

// One line in character. Deterministic: the same who, situation and context give the same line.
export function line(who, situation, ctx = {}) {
  const table = LINES[who] ?? {};
  let key = situation;
  if (ctx.demo && table[`${situation}-demo`] && (situation !== "start" || who !== "mendel" || ctx.k)) key = `${situation}-demo`;
  if (who === "mendel" && situation === "start" && ctx.demo && !ctx.k && ctx.fromQa) key = "start-qa";
  if (who === "bram" && situation === "built" && ctx.demo) key = "built-demo";
  const variants = table[key] ?? table[situation];
  if (!variants?.length) return "";
  const index = ctx.variant != null ? ctx.variant : hashString(`${who}:${situation}:${ctx.task ?? ctx.m ?? ""}:${ctx.n ?? ""}:${ctx.seed ?? ""}`);
  const bio = CREW[who]?.bio?.join(" ");
  const out = fill(variants[Math.abs(index) % variants.length], { bio, ...ctx });
  return out && !/[.!?…:]$/.test(out) ? `${out}.` : out;
}

// Sveta's summons, by the robot summoned.
export function summonLine(robot, ctx) {
  const key = { bram: "summon-bram", toma: "summon-toma", mendel: "summon-mendel", nixie: "summon-nixie" }[robot] ?? "summon-bram";
  return line("mira", ctx.check ? "summon-check" : key, ctx);
}

// "3 building, 1 in review, 2 waiting on you." from a state.
export function crewCounts(state, waiting = []) {
  const counts = { BUILDING: 0, REVIEW: 0, REWORK: 0 };
  for (const entry of state?.inFlight ?? []) {
    if (entry.role === "implementer") counts.BUILDING += 1;
    else if (entry.role === "verifier") counts.REVIEW += 1;
    else if (entry.role === "reworker") counts.REWORK += 1;
  }
  const parts = [];
  if (counts.BUILDING) parts.push(`${counts.BUILDING} building`);
  if (counts.REVIEW) parts.push(`${counts.REVIEW} in review`);
  if (counts.REWORK) parts.push(`${counts.REWORK} in rework`);
  const qa = (state?.milestones ?? []).filter((m) => m.qa?.state === "working").map((m) => m.id);
  if (qa.length) parts.push(`Vida walking ${qa.join(", ")}`);
  const crew = parts.length ? `${parts.join(", ")}.` : "Nobody is working right now.";
  const yours = waiting.length ? ` ${numberWord(waiting.length, "thing waits", "things wait")} for you.` : "";
  return `${crew}${yours}`.trim();
}

// ---------------------------------------------------------------- conversations

const plain = (text) => String(text ?? "").replace(/\*\*|__|`/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/<br\s*\/?>/g, " ").replace(/\s+/g, " ").trim();
const cut = (text, n) => {
  const t = plain(text);
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

// Splits items into pages of at most `size` characters (a dialogue box holds about three lines).
export function paginate(items, size = 190) {
  const pages = [];
  let page = "";
  for (const raw of items.filter(Boolean)) {
    const item = plain(raw);
    if (!page) page = item;
    else if (page.length + 1 + item.length <= size) page += ` ${item}`;
    else {
      pages.push(page);
      page = item;
    }
    while (page.length > size) {
      let at = page.lastIndexOf(" ", size);
      if (at < size / 2) at = size;
      pages.push(page.slice(0, at).trim());
      page = page.slice(at).trim();
    }
  }
  if (page) pages.push(page);
  return pages;
}

const ASK_NOTE = "The map can't hear Claude Code. Paste this there:";

function depsText(task) {
  const names = (task.dependsOn ?? []).flatMap((d) => (d.kind === "task" ? [`${d.reference}${d.label ? ` (${plain(d.label)})` : ""}`] : [`${d.reference}${d.label ? ` (${plain(d.label)})` : ""}`]));
  for (const ext of task.externalDependencies ?? []) if (!names.some((n) => n.startsWith(ext.taskId))) names.push(`${ext.taskId} (another milestone)`);
  return names;
}
function waitersOf(state, taskId) {
  const out = [];
  for (const milestone of state?.milestones ?? []) for (const task of milestone.tasks ?? []) if ((task.dependsOn ?? []).some((d) => (d.resolved ?? []).includes(taskId))) out.push(task.id);
  return [...new Set(out)];
}
const listText = (items) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

function options(target, extra, prompt) {
  return [...extra, { label: "Ask in Claude Code", action: "ask", prompt, note: ASK_NOTE }, { label: "Bye", action: "bye" }];
}

// target: { type: "robot", robot, taskId?, name?, milestoneId?, topic? } | { type: "thing", id, topic? } | { type: "lot", taskId, topic? }
// → { speaker, color, portrait (rows) | null, robot | null, thing | null, lines: [pages], options: [{ label, next | action, prompt }] }
export function conversation(target, world, state, docsModel, player = {}, { realState = null, demo = false } = {}) {
  const real = realState ?? state;
  const owner = player?.name || "friend";
  const waiting = waitingForYou(real, docsModel);
  const next = nextCommand(real, docsModel);
  const topic = target.topic ?? null;
  if (target.type === "robot") return robotTalk(target, world, state, real, docsModel, owner, waiting, next, topic, demo);
  if (target.type === "lot") return lotTalk(target.taskId, world, state, docsModel, topic, demo);
  return thingTalk(target, world, state, real, docsModel, waiting, next, topic);
}

function robotTalk(target, world, state, real, docsModel, owner, waiting, next, topic, demo) {
  const robot = target.robot;
  const crew = CREW[robot];
  const name = target.name ?? crew.name;
  const base = { speaker: name, color: crew.color, robot, portrait: robotPortrait(robot), thing: null };
  if (topic === "who") return { ...base, lines: paginate(crew.bio), options: options(target, [], `Explain what the ${crew.role} agent does in this project's workflow`) };
  if (robot === "mira") {
    if (topic === "waiting") {
      const lines = waiting.length ? paginate(waiting.map((w, i) => `${i + 1}. ${w.text} (${w.command})`)) : ["Nothing waits for you. The crew can work without you right now."];
      return { ...base, lines, options: options(target, [{ label: "Who is working?", next: "crew" }], "/plan-status") };
    }
    if (topic === "crew") {
      const rows = (state?.inFlight ?? []).filter((e) => ROBOT_BY_ROLE[e.role]).map((e) => `${e.taskId}: ${CREW[ROBOT_BY_ROLE[e.role]].name}, ${{ implementer: "building", verifier: "checking", reworker: "mending" }[e.role]}.`);
      const qa = (state?.milestones ?? []).filter((m) => m.qa?.state === "working").map((m) => `${m.id}: Vida walking it.`);
      const lines = paginate([crewCounts(state, []), ...rows, ...qa, demo ? "This is the demo: a simulated run, not read from the repo." : ""]);
      return { ...base, lines, options: options(target, [{ label: "What waits for me?", next: "waiting" }], "/plan-status") };
    }
    const first = !real?.plan
      ? line("mira", "greet-empty", { owner })
      : waiting.length
        ? line("mira", "greet-waiting", { owner, count: numberWord(waiting.length, "thing", "things"), first: waiting[0].text })
        : line("mira", "greet", { owner, why: "" });
    const lines = [first];
    if (real?.plan) lines.push(crewCounts(state, []), `Next: ${next.command}. ${next.why}`);
    else lines.push(`Next: ${next.command}. ${next.why}`);
    return { ...base, lines: paginate(lines, 190), options: options(target, real?.plan ? [{ label: "What waits for me?", next: "waiting" }, { label: "Who is working?", next: "crew" }, { label: "Who are you?", next: "who" }] : [{ label: "Who are you?", next: "who" }], next.command) };
  }
  // the other four: at a task, walking a milestone, or idle at the dock
  const taskId = target.taskId ?? null;
  if (robot === "nixie" && target.milestoneId) {
    const m = (state?.milestones ?? []).find((x) => x.id === target.milestoneId);
    const lines = [line("nixie", "working", { m: target.milestoneId, task: target.taskId ?? "it" })];
    if (m?.qa?.state === "done") lines.push(m.qa.findings ? line("nixie", "qa-done-found", { m: m.id, n: m.qa.findings }) : line("nixie", "qa-done", { m: m.id }));
    if (demo) lines.push("Demo: a simulated walk, not read from the repo.");
    return { ...base, lines: paginate(lines), options: options(target, [{ label: "Who are you?", next: "who" }], `Explain what the QA agent checks in ${target.milestoneId} and what it found`) };
  }
  if (!taskId) {
    const tour = waiting.find((w) => w.kind === "tour");
    const lines = [line(robot, "greet", { seed: owner }), robot === "nixie" && tour ? line("nixie", "call", { m: tour.ref }) : line(robot, "idle", { seed: owner.length })];
    return { ...base, lines: paginate(lines), options: options(target, [{ label: "Who are you?", next: "who" }], `Explain what the ${crew.role} agent does in this project's workflow`) };
  }
  const found = findTask(state, taskId);
  const task = found?.task;
  const ctx = { task: taskId, title: cut(task?.title ?? "", 60), demo, n: target.acCount, k: target.failedAc, fromQa: target.fromQa };
  if (topic === "needs") {
    const deps = task ? depsText(task) : [];
    return { ...base, lines: paginate([deps.length ? line(robot, "needs", { ...ctx, deps: listText(deps) }) : line(robot, "needs-none", ctx)]), options: options(target, [{ label: "Who waits for it?", next: "waits" }], `Explain what ${taskId} depends on and why`) };
  }
  if (topic === "waits") {
    const list = waitersOf(state, taskId);
    return { ...base, lines: paginate([list.length ? line(robot, "waits", { ...ctx, list: listText(list) }) : line(robot, "waits-none", ctx)]), options: options(target, [{ label: "What does it need?", next: "needs" }], `Explain what waits for ${taskId}`) };
  }
  const status = displayStatus(task);
  const lines = [status === "BLOCKED" ? line("bram", "blocked", ctx) : line(robot, "working", ctx)];
  if (task) lines.push(`${taskId} · ${STATUS_LABEL[status] ?? status}${demo ? " (simulated)" : ""} · wave ${task.wave ?? 1}.`);
  if (demo) lines.push("Demo: simulated work, not read from the repo.");
  return { ...base, lines: paginate(lines), options: options(target, [{ label: "What does it need?", next: "needs" }, { label: "Who waits for it?", next: "waits" }, { label: "Who are you?", next: "who" }], status === "BLOCKED" ? `Explain why ${taskId} is blocked and what I need to do` : `Explain ${taskId} (${plain(task?.title ?? "")}): what it needs and where it stands`) };
}

function lotTalk(taskId, world, state, docsModel, topic, demo) {
  const found = findTask(state, taskId);
  const base = { speaker: taskId, color: "#f6e6c8", robot: null, portrait: null, thing: "lot" };
  if (!found) return { ...base, lines: [`${taskId} is not in the plan any more.`], options: options({}, [], "/plan-status") };
  const { task, milestone } = found;
  const status = displayStatus(task);
  if (topic === "needs" || topic === "waits") {
    const items = topic === "needs" ? depsText(task) : waitersOf(state, taskId);
    const text = topic === "needs" ? (items.length ? `${taskId} needs ${listText(items)}.` : `${taskId} needs nothing first: it can start in wave 1.`) : items.length ? `${listText(items)} wait for ${taskId}.` : `No task waits for ${taskId}.`;
    return { ...base, lines: paginate([text]), options: options({}, [{ label: topic === "needs" ? "Who waits for it?" : "What does it need?", next: topic === "needs" ? "waits" : "needs" }], `Explain the dependencies of ${taskId}`) };
  }
  const objective = (milestone.objectives ?? []).find((o) => o.id === task.objective);
  const lines = [
    `${taskId}: ${plain(task.title)}.`,
    `${STATUS_LABEL[status] ?? status}${demo ? " (simulated)" : ""}. ${milestone.id}${objective ? ` / ${objective.id} ${plain(objective.title)}` : ""}, wave ${task.wave ?? 1}.${task.schemaChange ? " Changes the database schema." : ""}${task.verify ? " Verify: yes." : ""}`,
    task.inFlight ? `In flight: ${{ implementer: "Rade is building it", verifier: "Toma is checking it", reworker: "Spasa is mending it", landing: "verified, waiting to land", blocked: "blocked in its copy" }[task.inFlight.role] ?? task.inFlight.role} (${task.inFlight.branch}).` : "",
    task.qaFindings ? "It has QA findings." : "",
    `File: ${task.file}`,
  ];
  return { ...base, lines: paginate(lines), options: options({}, [{ label: "What does it need?", next: "needs" }, { label: "Who waits for it?", next: "waits" }], status === "BLOCKED" ? `Explain why ${taskId} is blocked and what I need to do` : `Explain ${taskId} (${plain(task.title)}): what it needs and where it stands`) };
}

function thingTalk(target, world, state, real, docsModel, waiting, next, topic) {
  const thing = (world?.things ?? []).find((t) => t.id === target.id) ?? { id: target.id, kind: target.id, title: target.id };
  const model = docsModel ?? {};
  const base = { speaker: thing.title, color: "#f6e6c8", robot: null, portrait: null, thing: thing.kind };
  const say = (lines, prompt, extra = []) => ({ ...base, lines: paginate(lines.filter(Boolean)), options: options({}, extra, prompt) });
  switch (thing.kind) {
    case "gate":
      return say(["The Gate. Everyone arrives here.", "This map is drawn from the plan's files. It only reads them: nothing you do here changes the repo."], "/plan-status");
    case "stand":
      return say([`Sveta's stand. ${crewCounts(state, waiting)}`], "/plan-status");
    case "dock":
      return say(["The dock. Rade, Toma, Vida and Spasa wait here between tasks. Robots at work stand at their lots."], "/plan-status");
    case "plantable": {
      const plan = real?.plan;
      if (!plan) return say(["The plan table is empty: there is no docs/plan/PLAN.md yet.", `Next: ${next.command}. ${next.why}`], next.command);
      const ms = (real.milestones ?? []).map((m) => `${m.id} ${plain(m.title)}: ${plain(m.status ?? "no status")}, ${m.mode} mode, ${numberWord(m.tasks?.length ?? 0, "task", "tasks")}.`);
      return say([`${plain(plan.title)}. Plan ${plain(plan.status ?? "without a status").toLowerCase()}.`, ...ms, `Next: ${next.command}. ${next.why}`], next.command);
    }
    case "charter": {
      const prd = model.prd;
      if (!prd) return say(["The Charter is staked out: docs/constitution/PRD.md isn't written yet."], "/plan-project");
      const users = (prd.users ?? []).map((u) => `${plain(u.user)}: ${plain(u.need)}.`);
      const planned = prd.features?.planned ?? [];
      const live = prd.features?.live ?? [];
      return say([`What we're building: ${cut(prd.what, 165)}`, users.length ? `Who it's for: ${users.join(" ")}` : "", `Features: ${live.length} live, ${(prd.features?.inProgress ?? []).length} in progress, ${planned.length} planned.`, ...planned.slice(0, 8).map((f) => `${plain(f.area)}: ${cut(f.what, 90)}.`)], "Summarise docs/constitution/PRD.md for me");
    }
    case "works": {
      const stack = model.tech?.stack ?? [];
      if (!stack.length) return say(["The Works are staked out: docs/constitution/Tech.md has no stack yet."], "/plan-project");
      const checks = (model.foundation?.checks ?? []).map((c) => `${plain(c.what)} (${plain(c.when)}).`);
      return say([`The stack, ${stack.length} pieces:`, ...stack.map((p) => `${plain(p.piece)}: ${plain(p.choice)}${p.version && !/^[—-]$/.test(plain(p.version)) ? ` ${plain(p.version)}` : ""}.`), checks.length ? `How it's checked: ${checks.join(" ")}` : ""], "Summarise docs/constitution/Tech.md: the stack and the checks");
    }
    case "vault": {
      const db = model.db;
      if (!db?.tables?.length) return say(["The Vault is staked out: docs/constitution/DB.md has no tables yet."], "/plan-project");
      return say([`${db.tables.length} tables${db.draft ? " (a draft)" : ""}:`, ...db.tables.map((t) => `${plain(t.table)}: ${cut(t.row, 70)}.`), ...(db.rules ?? []).slice(0, 3).map((r) => cut(r.text, 140))], "Summarise docs/constitution/DB.md: the tables and the rules");
    }
    case "cornerstone": {
      const f = model.foundation;
      if (!f) return say(["The Cornerstone is staked out: docs/discovery/foundation.md isn't written yet."], "/plan-project");
      const surfaces = (f.surfaces ?? []).map((s) => `${plain(s.surface)}: ${plain(s.who)}, ${plain(s.device)}.`);
      return say([cut(f.summary, 380), surfaces.length ? `Surfaces: ${surfaces.join(" ")}` : ""], "Summarise docs/discovery/foundation.md for me");
    }
    case "checkpoint": {
      const p = model.prerequisites;
      if (!p) return say(["The checkpoint has no list: there is no docs/plan/PREREQUISITES.md."], "/plan-status");
      const open = (p.items ?? []).filter((i) => !i.provided).map((i) => `${i.id} ${plain(i.name)} (${plain(i.who)}; needed by ${plain(i.neededBy)}).`);
      return say([`Prerequisites: ${p.provided} of ${p.total} provided.`, ...(open.length ? ["Still needed:", ...open] : ["Everything is in. The barrier is up."])], open.length ? "/plan-project" : "/plan-status");
    }
    case "board":
      return say(waiting.length ? [`${numberWord(waiting.length, "note", "notes")} for you:`, ...waiting.map((w, i) => `${i + 1}. ${w.text} Run: ${w.command}`)] : ["The board is clear. Nothing waits for you."], waiting[0]?.command ?? "/plan-status");
    case "depot": {
      const pieces = model.foundation?.pieces ?? [];
      const stack = model.tech?.stack ?? [];
      const rows = pieces.length ? pieces.map((p) => `${plain(p.name)}: ${cut(p.does, 70)}${p.version ? ` (${plain(p.version)})` : ""}.`) : stack.map((p) => `${plain(p.choice)}: ${cut(p.whatFor, 70)}.`);
      return say(rows.length ? [`One crate per piece, ${rows.length} in all:`, ...rows] : ["The depot is empty: no technology is written down yet."], "Explain the project's technology choices and why each was picked");
    }
    case "yardsign": {
      const m = (state?.milestones ?? []).find((x) => x.id === thing.ref);
      if (!m) return say(["This yard's milestone is gone from the plan."], "/plan-status");
      const planned = model.plan?.milestones?.find((x) => x.id === m.id);
      const counts = m.counts ?? {};
      const p = progressOf(m.tasks);
      const facts = m.tasks?.length
        ? [`${p.done} of ${p.total} built and checked. To do ${counts.TODO ?? 0}, review ${counts.REVIEW ?? 0}, rework ${counts.REWORK ?? 0}, QA ${counts.QA ?? 0}, done ${counts.DONE ?? 0}, blocked ${counts.BLOCKED ?? 0}.`, m.widestWave ? `Widest wave: ${m.widestWave.size} at once (wave ${m.widestWave.wave}).` : "", m.longestChain?.length ? `Longest chain: ${m.longestChain.length} tasks, ${m.longestChain.tasks.join(" → ")}.` : ""]
        : ["No tasks planned yet. The yard is staked out."];
      return say([`${m.id} ${plain(m.title)}: ${plain(m.status ?? "no status")}, ${m.mode} mode.`, planned?.goal ? `Goal: ${cut(planned.goal, 200)}` : "", ...facts], m.tasks?.length ? `/plan-status ${m.id}` : `/plan-milestone ${m.id}`);
    }
    case "lanesign": {
      const [mid, oid] = String(thing.ref).split("/");
      const m = (state?.milestones ?? []).find((x) => x.id === mid);
      const o = m?.objectives?.find((x) => x.id === oid);
      const tasks = (m?.tasks ?? []).filter((t) => t.objective === oid);
      const p = progressOf(tasks);
      return say([`${thing.ref} ${plain(o?.title ?? "")}: ${plain(o?.status ?? "")}.`, `${p.done} of ${p.total} tasks built and checked: ${tasks.map((t) => t.id).join(", ")}.`], `Explain objective ${thing.ref}`);
    }
    case "pad": {
      const all = (state?.milestones ?? []).flatMap((m) => m.tasks ?? []);
      const p = progressOf(all);
      const bands = (state?.milestones ?? []).map((m) => {
        const q = progressOf(m.tasks);
        return q.total ? `${m.id}: ${q.done} of ${q.total}.` : `${m.id}: blueprint, no tasks yet.`;
      });
      return say([`The big build: one ${world?.monument?.kind ?? "build"}, one band per milestone, one segment per task. ${p.done} of ${p.total} segments finished.`, ...bands], "/plan-status");
    }
    default:
      return say([thing.title ?? thing.id], "/plan-status");
  }
}

// What a robot says when the owner comes near and something of theirs waits (once per visit).
export function callLine(robot, entry, owner) {
  if (robot === "mira") return line("mira", "call", { owner, count: "things", first: entry?.text ?? "" });
  if (robot === "nixie") return line("nixie", "call", { m: entry?.ref });
  if (robot === "bram") return line("bram", "blocked", { task: entry?.ref });
  return entry?.text ?? "";
}

export { milestoneStage };
