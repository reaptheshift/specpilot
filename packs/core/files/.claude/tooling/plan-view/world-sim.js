// Loxper world: the Demo. Pure. A simulated run over the real plan, with the 3D page's rules (app.js createDemo /
// stepDemo): a task starts when every dependency is built and committed, up to the "agents at once" limit; one schema
// task at a time; building takes 6 to 9 s, a check and a rework about 4 s, landing 1.2 s; a Verify: yes task gets its
// own verifier and fails its first check one time in four; every other task is committed and waits for the milestone
// check; then the milestone verifier walks the milestone, then the QA agent, who finds one thing to fix; 6 s after the
// QA walk is done, the next milestone with tasks starts (after the last, the run starts over).
//
// The sim keeps the same shape as Live (task.status, task.inFlight, state.inFlight, milestone.qa) so the page has one
// code path, plus state.sim with what only the demo knows (phases, progress, the walkers). Where the 3D page waited for
// its figures (a worker reaching its task, the walkers' steps), the sim times them itself: a summon every 0.75 s, then
// 1.6 s for the beam to land the worker, 1.2 s from one task to the next on a walk.

import { crewNames } from "./world-model.js";
import { createRandom } from "./world-art.js";

const STEP_SECONDS = { BUILDING: [6, 9], REVIEW: [3.6, 4.4], REWORK: [3.6, 4.4], LANDING: [1.2, 1.2] };
const ACTIVE = new Set(["BUILDING", "REVIEW", "REWORK"]);
const ROLE = { BUILDING: "implementer", REVIEW: "verifier", REWORK: "reworker", LANDING: "landing" };
const ROBOT = { implementer: "bram", verifier: "toma", reworker: "mendel" };
export const TIMING = { summonGap: 0.75, beam: 1.6, arrivalTimeout: 12, hop: 1.2, checkLook: 1.4, qaLook: 3.6, qaAlert: 1.8, restart: 6 };
export const TRY_INPUTS = ['""', '" "', "200 chars", "ćžš", "an emoji", "<script>", "'; --", "-1", "0", "2×click", "back ←", "offline", "375px"];

const clone = (value) => JSON.parse(JSON.stringify(value ?? {}));
const byWaveThenId = (a, b) => (a.wave ?? 1) - (b.wave ?? 1) || String(a.id).localeCompare(String(b.id), "en", { numeric: true });

export function createSim(input, { agents = 10, seed = 1 } = {}) {
  const state = clone(input);
  state.milestones = Array.isArray(state.milestones) ? state.milestones : [];
  state.inFlight = [];
  const random = createRandom(seed);
  let agentLimit = agents;
  const runnable = state.milestones.filter((m) => (m.tasks ?? []).length);
  let run = null;
  let clock = 0;
  let runIndex = 0;
  let restartAt = null;
  let lastSummon = -Infinity;
  const queue = []; // workers waiting for their summon: { taskId, role }

  function resetAll() {
    for (const milestone of state.milestones) {
      milestone.qa = null;
      for (const task of milestone.tasks ?? []) {
        task.status = "TODO";
        task.inFlight = null;
        task.qaFindings = false;
      }
    }
    state.inFlight = [];
    queue.length = 0;
  }

  function startRun(index) {
    const milestone = runnable[index] ?? null;
    if (!milestone) return null;
    const dependencies = new Map(milestone.tasks.map((task) => [task.id, []]));
    for (const edge of milestone.edges ?? []) dependencies.get(edge.to)?.push(edge.from);
    const order = [...milestone.tasks].sort(byWaveThenId);
    const tasks = new Map(milestone.tasks.map((task) => [task.id, fresh(task.schemaChange, task.verify ?? milestone.mode !== "light")]));
    return { milestone, order, dependencies, tasks, finalPhase: milestone.mode === "light" ? "DONE" : "QA", check: null, qa: null };
  }

  function fresh(schemaChange, verify) {
    return { phase: "TODO", startedAt: null, until: null, duration: 0, waitingSince: 0, reworked: false, schemaChange: Boolean(schemaChange), verify: Boolean(verify), acCount: 3 + (schemaChange ? 2 : 0) + (verify ? 1 : 0), failedAc: null, summonAt: null, arriveAt: null, arrived: false, fromQa: false };
  }

  const settled = (phase) => phase === run.finalPhase || phase === "COMMITTED";

  function begin(taskId, t, phase, events) {
    t.phase = phase;
    t.startedAt = null;
    t.until = null;
    t.waitingSince = clock;
    t.arrived = false;
    t.summonAt = null;
    t.arriveAt = null;
    const [low, high] = STEP_SECONDS[phase] ?? [0, 0];
    t.duration = low + random() * (high - low);
    if (phase === "LANDING") startClock(t);
    else if (ACTIVE.has(phase)) queue.push({ taskId, role: ROLE[phase] });
    events.push({ type: "phase", taskId, phase });
  }

  function startClock(t) {
    t.startedAt = clock;
    t.until = clock + t.duration;
  }

  function advance(taskId, t, events) {
    const milestoneId = run.milestone.id;
    if (t.phase === "BUILDING") {
      events.push({ type: "built", taskId, milestoneId, role: "implementer" });
      begin(taskId, t, t.verify ? "REVIEW" : "LANDING", events);
    } else if (t.phase === "REVIEW") {
      if (!t.reworked && random() < 0.25) {
        t.reworked = true;
        t.failedAc = 1 + Math.floor(random() * t.acCount);
        t.fromQa = false;
        events.push({ type: "verdict-fail", taskId, milestoneId, role: "verifier", ac: t.acCount, k: t.failedAc });
        begin(taskId, t, "REWORK", events);
      } else {
        events.push({ type: "verdict-pass", taskId, milestoneId, role: "verifier", ac: t.acCount });
        begin(taskId, t, "LANDING", events);
      }
    } else if (t.phase === "REWORK") {
      events.push({ type: "rework-done", taskId, milestoneId, role: "reworker", k: t.failedAc });
      begin(taskId, t, "REVIEW", events);
    } else if (t.phase === "LANDING") {
      const checked = t.verify || run.check?.state === "done";
      t.phase = checked ? run.finalPhase : "COMMITTED";
      t.until = null;
      t.startedAt = null;
      events.push({ type: "landed", taskId, milestoneId, committed: !checked });
    }
  }

  function walkerStep(walker, look, events, onLook, onEnd) {
    // a walker hops to the next task (TIMING.hop), looks (look seconds), then the next
    if (walker.state !== "working") return;
    if (walker.waitUntil != null && clock < walker.waitUntil) return;
    if (walker.mode === "arriving") {
      walker.mode = "hop";
      walker.waitUntil = walker.startAt;
      return;
    }
    if (walker.mode === "hop") {
      if (walker.index >= run.order.length) {
        onEnd();
        return;
      }
      walker.mode = "look";
      walker.taskId = run.order[walker.index].id;
      walker.waitUntil = clock + look(walker.taskId);
      onLook(walker.taskId);
      return;
    }
    if (walker.mode === "look") {
      walker.index += 1;
      walker.mode = "hop";
      walker.taskId = run.order[walker.index]?.id ?? walker.taskId;
      walker.waitUntil = clock + TIMING.hop;
    }
  }

  function step(dtSeconds) {
    const events = [];
    if (!run) return events;
    clock += Math.max(0, dtSeconds);
    const milestoneId = run.milestone.id;

    // the restart pause after a finished QA walk
    if (restartAt !== null) {
      if (clock >= restartAt) {
        restartAt = null;
        runIndex += 1;
        if (runIndex >= runnable.length) {
          runIndex = 0;
          resetAll();
          events.push({ type: "restart" });
        }
        run = startRun(runIndex);
        lastSummon = -Infinity;
        project(events);
      }
      return events;
    }

    // summons, one every 0.75 s; a summoned worker lands 1.6 s later and its step's clock starts
    while (queue.length && clock - lastSummon >= TIMING.summonGap) {
      const next = queue.shift();
      const t = run.tasks.get(next.taskId);
      if (!t || ROLE[t.phase] !== next.role) continue;
      lastSummon = clock;
      t.summonAt = clock;
      t.arriveAt = clock + TIMING.beam;
      events.push({ type: "summon", taskId: next.taskId, milestoneId, role: next.role, robot: ROBOT[next.role], ac: t.acCount, k: t.failedAc, fromQa: t.fromQa });
    }

    for (const [taskId, t] of run.tasks) {
      if (t.until !== null && clock >= t.until) advance(taskId, t, events);
      else if (t.until === null && ACTIVE.has(t.phase)) {
        if (t.arriveAt !== null && clock >= t.arriveAt) {
          t.arrived = true;
          startClock(t);
          events.push({ type: "arrive", taskId, milestoneId, role: ROLE[t.phase], robot: ROBOT[ROLE[t.phase]], ac: t.acCount, k: t.failedAc, fromQa: t.fromQa });
        } else if (clock - t.waitingSince > TIMING.arrivalTimeout) {
          t.arrived = true;
          startClock(t);
        }
      }
    }

    // start every ready task up to the agent limit; one schema-changing task at a time
    const states = [...run.tasks.values()];
    let active = states.filter((t) => ACTIVE.has(t.phase)).length;
    let schemaBusy = states.some((t) => t.schemaChange && (ACTIVE.has(t.phase) || t.phase === "LANDING"));
    for (const task of run.order) {
      if (active >= agentLimit) break;
      const t = run.tasks.get(task.id);
      if (t.phase !== "TODO") continue;
      if (!run.dependencies.get(task.id).every((id) => settled(run.tasks.get(id)?.phase ?? run.finalPhase))) continue;
      if (t.schemaChange && schemaBusy) continue;
      begin(task.id, t, "BUILDING", events);
      active += 1;
      if (t.schemaChange) schemaBusy = true;
    }

    // every task built and committed: the milestone check, the milestone verifier's walk first
    if (!run.check && states.every((t) => settled(t.phase))) {
      run.check = { state: "working", index: 0, mode: "arriving", startAt: clock + TIMING.beam, waitUntil: null, taskId: run.order[0]?.id ?? null };
      events.push({ type: "check-start", milestoneId, role: "verifier", robot: "toma" });
    }
    if (run.check?.state === "working") {
      walkerStep(run.check, () => TIMING.checkLook, events, (taskId) => events.push({ type: "check-look", taskId, milestoneId, role: "verifier", robot: "toma" }), () => {
        run.check.state = "done";
        run.check.taskId = null;
        for (const t of run.tasks.values()) if (t.phase === "COMMITTED") t.phase = run.finalPhase;
        events.push({ type: "check-done", milestoneId, n: run.order.length });
      });
    }

    // then the QA agent walks it and finds one thing to fix
    if (run.check?.state === "done" && !run.qa && states.every((t) => t.phase === run.finalPhase)) {
      const n = run.order.length;
      const pick = run.order[Math.min(n - 1, Math.floor(n * (0.35 + random() * 0.35)))];
      run.qa = { state: "working", index: 0, mode: "arriving", startAt: clock + TIMING.beam, waitUntil: null, taskId: run.order[0]?.id ?? null, findings: new Set(pick ? [pick.id] : []), found: new Set(), alertUntil: null, tries: 0 };
      events.push({ type: "qa-start", milestoneId, role: "qa", robot: "nixie" });
    }
    if (run.qa?.state === "working") {
      const qa = run.qa;
      if (qa.alertUntil !== null && clock >= qa.alertUntil) {
        qa.alertUntil = null;
        const t = run.tasks.get(qa.taskId);
        qa.found.add(qa.taskId);
        t.reworked = true;
        t.failedAc = null;
        t.fromQa = true;
        events.push({ type: "qa-find", taskId: qa.taskId, milestoneId, role: "qa", robot: "nixie" });
        begin(qa.taskId, t, "REWORK", events);
      }
      if (qa.alertUntil === null) {
        const lookingAt = qa.mode === "look" ? qa.taskId : null;
        if (lookingAt && qa.findings.has(lookingAt) && !qa.found.has(lookingAt) && clock >= qa.waitUntil) qa.alertUntil = clock + TIMING.qaAlert;
        else
          walkerStep(qa, () => TIMING.qaLook, events, (taskId) => {
            qa.tries += 1;
            events.push({ type: "qa-try", taskId, milestoneId, role: "qa", robot: "nixie", input: TRY_INPUTS[(qa.tries * 3) % TRY_INPUTS.length] });
          }, () => {
            if ([...run.tasks.values()].every((t) => t.phase === run.finalPhase)) {
              qa.state = "done";
              qa.taskId = null;
              restartAt = clock + TIMING.restart;
              events.push({ type: "qa-done", milestoneId, n: qa.found.size, last: runIndex === runnable.length - 1 });
            }
          });
      }
    }

    project(events);
    return events;
  }

  // Writes the sim's truth into the Live shape (statuses, in-flight entries, QA) and state.sim; names the crew.
  function project(events = []) {
    const inFlight = [];
    const simTasks = {};
    if (run) {
      for (const task of run.milestone.tasks) {
        const t = run.tasks.get(task.id);
        const landedAs = t.verify || run.check?.state === "done" ? "QA" : "REVIEW";
        task.status = t.phase === "LANDING" ? landedAs : t.phase === "COMMITTED" ? "REVIEW" : t.phase === "BUILDING" ? "TODO" : t.phase;
        const role = ROLE[t.phase] ?? null;
        task.inFlight = role ? { branch: `task/${task.id} (simulated)`, worktreePath: null, role } : null;
        task.qaFindings = Boolean(run.qa?.found.has(task.id));
        if (role) inFlight.push({ taskId: task.id, branch: `task/${task.id} (simulated)`, worktreePath: null, copyStatus: task.status, role, milestone: run.milestone.id });
        const progress = t.until !== null && t.startedAt !== null ? Math.max(0, Math.min(1, (clock - t.startedAt) / Math.max(0.01, t.until - t.startedAt))) : 0;
        simTasks[task.id] = { phase: t.phase, progress, arrived: t.arrived || t.phase === "LANDING", summoned: t.summonAt !== null, acCount: t.acCount, failedAc: t.failedAc, fromQa: t.fromQa, verify: t.verify };
      }
      const qa = run.qa;
      run.milestone.qa = qa ? (qa.state === "working" ? { state: "working", runId: "demo" } : { state: "done", runId: "demo", findings: qa.found.size }) : null;
      const counts = { TODO: 0, REVIEW: 0, REWORK: 0, QA: 0, DONE: 0, BLOCKED: 0 };
      for (const task of run.milestone.tasks) counts[task.status] = (counts[task.status] ?? 0) + 1;
      run.milestone.counts = counts;
    }
    state.inFlight = inFlight;
    const walker = (w) => (w ? { state: w.state, taskId: w.taskId, mode: w.mode, arrived: w.mode !== "arriving", alert: Boolean(w.alertUntil) } : null);
    state.sim = { milestoneId: run?.milestone.id ?? null, clock, agents: agentLimit, check: walker(run?.check), qa: run?.qa ? { ...walker(run.qa), findings: [...run.qa.found] } : null, tasks: simTasks };
    const names = crewNames(inFlight);
    for (const event of events) if (event.taskId && event.robot && !event.name) event.name = event.robot === "nixie" ? "Vida" : event.type.startsWith("check") ? "Toma" : names.get(event.taskId) ?? null;
    for (const event of events) if (!event.name && event.robot === "toma") event.name = "Toma";
    for (const event of events) if (!event.name && event.robot === "nixie") event.name = "Vida";
  }

  resetAll();
  run = startRun(0);
  project();

  return {
    state,
    step,
    setAgents(n) {
      agentLimit = Math.max(1, Math.min(30, Math.floor(n) || 1));
    },
    get clock() {
      return clock;
    },
    get milestoneId() {
      return run?.milestone.id ?? null;
    },
  };
}
