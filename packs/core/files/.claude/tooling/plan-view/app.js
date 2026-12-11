// plan-view page: draws one milestone's task graph in 3D and keeps it in step with /state.json.
// Live mode shows what the repo says; demo mode plays a simulated run over the same graph.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { ROLES, loadFigureTemplates, makeFigure, disposeFigure, figureSource, figureClipNames } from "./figures.js";
import { buildTaskShape, styleShape, setVisibleFragments, nextFragment, createRandom } from "./task-shapes.js";
import { Effects, createStamp, setStampOpacity, createProgressRing, createScanRig, glowTexture } from "./effects.js";

// ---------------------------------------------------------------- constants

const STATUS = {
  TODO: { color: "#475569", label: "To do" },
  BUILDING: { color: "#F59E0B", label: "Being built" },
  REVIEW: { color: "#2DD4BF", label: "In review" },
  REWORK: { color: "#F87171", label: "Rework" },
  QA: { color: "#A78BFA", label: "QA, waiting for the owner" },
  DONE: { color: "#4ADE80", label: "Done" },
  BLOCKED: { color: "#EF4444", label: "Blocked" },
};
const STATUS_ORDER = ["TODO", "BUILDING", "REVIEW", "REWORK", "QA", "DONE", "BLOCKED"];
const ACTIVE_STATUSES = new Set(["BUILDING", "REVIEW", "REWORK"]);
const WORKER_ROLES = ["implementer", "verifier", "reworker"];
const KIND_TEXT = { schema: "Database: changes the schema", ui: "Panel: a UI task", research: "Lens or prism: research", piece: "Piece" };

const COLORS = {
  background: "#0F1419",
  laneA: "#141C24",
  laneB: "#111820",
  grid: "#1F2A35",
  edge: "#7F90A6",
  edgeIn: "#E2E8F0",
  edgeOut: "#7DD3FC",
  platform: "#1C2630",
  gold: "#F4D58D",
  landing: "#DDD6FE",
  spark: "#FDE68A",
  check: "#BBF7D0",
  cross: "#F87171",
};

const LAYOUT = { column: 3.4, stack: 2.4, lanePadding: 1.3, nodeWidth: 1.15, nodeHeight: 0.8 };
const POLL_INTERVAL_MS = 3000;
const FIT_DIRECTION = new THREE.Vector3(0, 0.85, 1).normalize();
const LOD_FULL_COLUMN_PX = 100;
const LOD_ID_COLUMN_PX = 46;
const LOD_TINY_COLUMN_PX = 25;
// The first view aims a little closer than "titles fit", so the figures read too.
const START_COLUMN_PX = 128;
const LABEL_HEIGHT = 1.22;

// The worker life cycle, in seconds (scaled by the demo speed in demo mode).
const LIFE = {
  summon: 1.4,
  appearFrom: 0.45,
  appearTo: 1.2,
  stepOut: 0.45,
  crouch: 0.34, // the wind-up at the platform's edge
  jump: 1.0, // in the air
  jumpRise: 1.0, // how far the leap rises above the platform before it falls
  land: 0.5,
  runSpeed: 4.6,
  walkSpeed: 1.5,
  verdict: 1.8,
  leaveDistance: 0.9,
  dissolve: 0.8,
};
// `landingReach` is how far from the platform's centre a worker lands: far enough to read as a leap,
// short of the first row of tasks.
const PLATFORM = { radius: 1.6, top: 0.12, slotRadius: 1.0, edgeRadius: 1.45, landingReach: 3.9 };
// Summon spots on the platform, beside the orchestrator rather than in front of it.
const SUMMON_SLOT_ANGLES = [0.62, -0.62, 1.2, -1.2];
// One worker appears at a time; the next summon starts this long after the previous one.
const SUMMON_GAP = 0.75;
// Where a worker stands: in the corridor to the left of its task, a little to the front, facing it
// side-on. In front of a task it would stand under the label of the task in the next row.
const WORK_SPOT = { x: -1.35, z: 0.35 };
const WAIT_SPOT = { x: 1.4, z: 0.35 };
// The QA agent looks at a task from the front, out of the other workers' way.
const QA_SPOT = { x: 1.25, z: 0.8 };
// How long the QA agent inspects each task (at least one pass of its own work clip), how long it shows
// what it found, and how long it waves the task back to rework.
const QA_LOOK = { seconds: 3.6, alertSeconds: 1.8, rejectSeconds: 1.6 };
// The milestone check's verifier walks the milestone once: a short look at every task.
const CHECK_LOOK = { seconds: 1.4 };
// While it inspects a task, the QA agent throws the inputs it tries at it: small cards from its clipboard,
// one every `every` seconds from `start`, at most `perTask` per task and `max` in the air.
const THROWS = { every: 0.85, start: 0.5, perTask: 4, flight: 0.75, max: 6, bounce: 0.6, stuck: 1.4 };
const TRY_INPUTS = ['""', '" "', "200 chars", "ćžš", "🙂", "<script>", "'; --", "-1", "0", "2×click", "back ←", "offline", "📱 375px"];
// Speech bubbles over the figures: how long a line stays, how many at once, how long a line may be.
const TALK = { seconds: 2.5, max: 6, length: 40 };
// Three running lanes in the corridor: the middle one this far left of the work spots, the others beside it.
const RUN_LANES = { clearance: 0.9, spacing: 0.3 };
const FACE_POINT = { x: 0, z: 0.15 };
// Live mode has no progress number: the piece is revealed towards 90% while a builder works.
const LIVE_REVEAL = { limit: 0.9, seconds: 45 };
// The follow camera: it frames one worker at a time, close enough that a worker is about 110 px or
// more tall at 1440×900, and glides calmly between shots. It looks from the front right and lower than
// the overview: workers face their task from its left, so this shows their front, and workers stacked
// in one lane stand apart on screen instead of one behind the other.
const FOLLOW = {
  direction: new THREE.Vector3(0.8, 0.8, 1).normalize(),
  smoothTime: 0.9, // seconds a glide takes to settle
  maxSpeed: 11, // world units per second, so long moves stay calm
  platformDistance: 13, // camera distance for a summon on the platform
  travelDistance: 14, // for the jump and the run
  workDistance: 12.5, // for work at a task
  workHold: 6.5, // seconds on a builder's work: three or four blows
  reworkHold: 5.5, // seconds on a reworker's work
  scanMax: 12, // a verifier is followed through its scan and verdict, at most this long
  revisitAfter: 18, // a worker just shown is passed over this long while others are busy
  resumeAfter: 8, // in Demo, seconds without a move by hand before following comes back
};
const FOLLOW_HINT = "Following the work. Drag, zoom or Fit to look around.";
const LOOKING_HINT = `Looking around. Following comes back after ${FOLLOW.resumeAfter} seconds without a move.`;
const DEMO_STEP_SECONDS = { BUILDING: [6, 9], REVIEW: [3.6, 4.4], REWORK: [3.6, 4.4], LANDING: [1.2, 1.2] };
const DEMO_ARRIVAL_TIMEOUT = 12;

const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let reducedMotion = reducedMotionQuery.matches;
reducedMotionQuery.addEventListener("change", (event) => {
  reducedMotion = event.matches;
});

// ---------------------------------------------------------------- app state

const app = {
  realState: null,
  milestoneId: null,
  mode: "live",
  demo: null,
  demoSeed: 7,
  agentsLimit: 10,
  // Speech bubbles over the figures ("Show talk" in the panel).
  showTalk: true,
  demoSpeed: 1,
  selectedTaskId: null,
  hoveredTaskId: null,
  view: null,
  lastFetchOk: null,
  lastFetchAt: null,
  paused: false,
  hits: 0,
  // Life-cycle seconds (demo speed applied), for the follow camera's holds and the age of events.
  lifeTime: 0,
  follow: false,
  // Seconds since the page started, paused with the scene (a test script can freeze a moment).
  time: 0,
};

function clockNow() {
  return app.time;
}

const ui = {
  stage: document.getElementById("stage"),
  sceneContainer: document.getElementById("scene"),
  sceneMessage: document.getElementById("scene-message"),
  tooltip: document.getElementById("tooltip"),
  demoBadge: document.getElementById("demo-badge"),
  viewHint: document.getElementById("view-hint"),
  fitButton: document.getElementById("fit-button"),
  followButton: document.getElementById("follow-button"),
  planTitle: document.getElementById("plan-title"),
  connection: document.getElementById("connection"),
  milestoneSelect: document.getElementById("milestone-select"),
  milestoneMeta: document.getElementById("milestone-meta"),
  modeLive: document.getElementById("mode-live"),
  modeDemo: document.getElementById("mode-demo"),
  demoControls: document.getElementById("demo-controls"),
  agentsRange: document.getElementById("agents-range"),
  agentsOutput: document.getElementById("agents-output"),
  talkToggle: document.getElementById("talk-toggle"),
  speedSelect: document.getElementById("speed-select"),
  demoRestart: document.getElementById("demo-restart"),
  statusCounts: document.getElementById("status-counts"),
  graphFacts: document.getElementById("graph-facts"),
  inFlight: document.getElementById("in-flight"),
  taskSelect: document.getElementById("task-select"),
  taskDetails: document.getElementById("task-details"),
  branchName: document.getElementById("branch-name"),
  commits: document.getElementById("commits"),
  warnings: document.getElementById("warnings"),
  warningsSummary: document.getElementById("warnings-summary"),
  warningsList: document.getElementById("warnings-list"),
  legend: document.getElementById("legend"),
};

// ---------------------------------------------------------------- DOM helper

function createElement(tagName, options = {}, children = []) {
  const element = document.createElement(tagName);
  if (options.className) element.className = options.className;
  if (options.text !== undefined) element.textContent = options.text;
  if (options.attributes) for (const [name, attributeValue] of Object.entries(options.attributes)) element.setAttribute(name, attributeValue);
  if (options.style) Object.assign(element.style, options.style);
  if (options.onClick) element.addEventListener("click", options.onClick);
  for (const child of children) if (child !== null && child !== undefined && child !== false) element.append(child);
  return element;
}

function swatch(color, round = false) {
  return createElement("span", { className: round ? "swatch round" : "swatch", style: { background: color }, attributes: { "aria-hidden": "true" } });
}

function taskButton(taskId) {
  return createElement("button", { className: "link-button", text: taskId, attributes: { type: "button" }, onClick: () => selectTask(taskId, { focusCamera: true }) });
}

// ---------------------------------------------------------------- three.js setup

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
ui.sceneContainer.append(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.className = "label-layer lod-id";
ui.sceneContainer.append(labelRenderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.background);

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 3000);
camera.position.set(0, 40, 40);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.screenSpacePanning = true;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 3;
controls.maxDistance = 900;

scene.add(new THREE.HemisphereLight("#DCE3EA", "#0F1419", 1.25));
const keyLight = new THREE.DirectionalLight("#FFFFFF", 1.35);
keyLight.position.set(-30, 60, 40);
scene.add(keyLight);

// Only polished pieces reflect it: a restrained shine for finished work.
const environmentGenerator = new THREE.PMREMGenerator(renderer);
const environment = environmentGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

const effects = new Effects(scene);
const platformGlow = glowTexture();

function keepGeometry(geometry) {
  geometry.userData.keep = true;
  return geometry;
}

const sharedGeometry = {
  hitBox: keepGeometry(new THREE.BoxGeometry(1.3, 1.1, 1.3)),
  arrow: keepGeometry(new THREE.ConeGeometry(0.14, 0.36, 14)),
  ring: keepGeometry(new THREE.RingGeometry(0.95, 1.1, 48)),
  marker: keepGeometry(new THREE.ConeGeometry(0.2, 0.34, 4)),
};
const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });

const selectionRing = new THREE.Mesh(sharedGeometry.ring, new THREE.MeshBasicMaterial({ color: "#E6E9EE", transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
selectionRing.rotation.x = -Math.PI / 2;
selectionRing.visible = false;
scene.add(selectionRing);
const hoverRing = new THREE.Mesh(sharedGeometry.ring, new THREE.MeshBasicMaterial({ color: "#E6E9EE", transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
hoverRing.rotation.x = -Math.PI / 2;
hoverRing.visible = false;
scene.add(hoverRing);

const graph = {
  milestone: null,
  signature: "",
  layout: null,
  root: null,
  nodes: new Map(),
  nodeMeshes: [],
  edges: [],
  edgeLines: [],
  orchestrator: null,
  workers: new Map(),
  landingMarkers: new Map(),
  qaMarkers: new Map(),
  // The QA agent's thrown inputs and the figures' speech bubbles.
  throws: [],
  talk: [],
  workerRoot: new THREE.Group(),
};
scene.add(graph.workerRoot);

let cameraTween = null;
let lodState = { level: "", narrowWaves: null, labelMax: 0 };
let nextWorkerId = 1;
const effectRandom = createRandom(99);
const GOLD = new THREE.Color(COLORS.gold);

function disposeObject(object) {
  object.traverse((child) => {
    if (child.element instanceof Element) child.element.remove();
    if (child.geometry && !child.geometry.userData.keep) child.geometry.dispose();
    if (child.material && child.material !== hitMaterial) [].concat(child.material).forEach((material) => material.dispose());
  });
}

// ---------------------------------------------------------------- layout

// Waves run left to right; each objective gets its own lane (a row), so a person can still find their place.
function computeLayout(milestone) {
  const laneDefinitions = milestone.objectives.length
    ? milestone.objectives.map((objective) => ({ key: objective.id, title: objective.title, taskIds: new Set(objective.taskIds) }))
    : [];
  const unassigned = milestone.tasks.filter((task) => !laneDefinitions.some((lane) => lane.taskIds.has(task.id)));
  if (unassigned.length || laneDefinitions.length === 0) {
    laneDefinitions.push({ key: laneDefinitions.length ? "—" : milestone.id, title: laneDefinitions.length ? "No objective" : milestone.title, taskIds: new Set(unassigned.map((task) => task.id)) });
  }

  const positions = new Map();
  const lanes = [];
  let laneStartZ = 0;
  for (const lane of laneDefinitions) {
    const laneTasks = milestone.tasks.filter((task) => lane.taskIds.has(task.id));
    if (laneTasks.length === 0) continue;
    const perWave = new Map();
    for (const task of laneTasks) {
      if (!perWave.has(task.wave)) perWave.set(task.wave, []);
      perWave.get(task.wave).push(task);
    }
    const depth = Math.max(...[...perWave.values()].map((tasksInWave) => tasksInWave.length));
    const laneSize = depth * LAYOUT.stack + LAYOUT.lanePadding;
    for (const [wave, tasksInWave] of perWave) {
      const offset = (depth - tasksInWave.length) * LAYOUT.stack * 0.5;
      tasksInWave.forEach((task, index) => {
        positions.set(task.id, new THREE.Vector3((wave - 1) * LAYOUT.column, LAYOUT.nodeHeight / 2, laneStartZ + LAYOUT.lanePadding / 2 + offset + (index + 0.5) * LAYOUT.stack));
      });
    }
    lanes.push({ key: lane.key, title: lane.title, zMin: laneStartZ, zMax: laneStartZ + laneSize });
    laneStartZ += laneSize;
  }

  const waveCount = Math.max(1, milestone.waves.length);
  const bounds = { minX: 0, maxX: (waveCount - 1) * LAYOUT.column, minZ: 0, maxZ: laneStartZ };
  const platform = new THREE.Vector3((bounds.minX + bounds.maxX) / 2, 3.6, bounds.minZ - 3.4);
  return { positions, lanes, bounds, waveCount, platform };
}

function taskKind(task) {
  return task.kind ?? (task.schemaChange ? "schema" : "piece");
}

function graphSignature(milestone) {
  return JSON.stringify([
    milestone.id,
    milestone.tasks.map((task) => [task.id, task.wave, task.objective, task.schemaChange, taskKind(task), task.title]),
    milestone.edges.map((edge) => [edge.from, edge.to, edge.label, edge.redundant]),
    milestone.objectives.map((objective) => [objective.id, objective.title]),
  ]);
}

// ---------------------------------------------------------------- scene building

function buildFloor(root, layout) {
  const { bounds } = layout;
  const minX = bounds.minX - 9;
  const maxX = bounds.maxX + 5;
  const minZ = bounds.minZ - 8;
  const maxZ = bounds.maxZ + 4;
  const step = LAYOUT.column / 2;
  const points = [];
  for (let x = minX; x <= maxX + 0.001; x += step) points.push(x, 0, minZ, x, 0, maxZ);
  for (let z = minZ; z <= maxZ + 0.001; z += step) points.push(minX, 0, z, maxX, 0, z);
  const gridGeometry = new THREE.BufferGeometry();
  gridGeometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  const grid = new THREE.LineSegments(gridGeometry, new THREE.LineBasicMaterial({ color: COLORS.grid, transparent: true, opacity: 0.55 }));
  grid.position.y = 0.002;
  root.add(grid);

  layout.lanes.forEach((lane, index) => {
    const width = bounds.maxX - bounds.minX + LAYOUT.column;
    const band = new THREE.Mesh(
      new THREE.PlaneGeometry(width, lane.zMax - lane.zMin - 0.2),
      new THREE.MeshBasicMaterial({ color: index % 2 ? COLORS.laneB : COLORS.laneA, transparent: true, opacity: 0.85 }),
    );
    band.rotation.x = -Math.PI / 2;
    band.position.set((bounds.minX + bounds.maxX) / 2, 0.006, (lane.zMin + lane.zMax) / 2);
    root.add(band);

    const element = createElement("div", { className: "lane-label" }, [createElement("span", { className: "id", text: lane.key }), createElement("span", { className: "title", text: lane.title })]);
    const label = new CSS2DObject(element);
    label.center.set(1, 0.5);
    label.position.set(bounds.minX - LAYOUT.column / 2 - 0.3, 0, (lane.zMin + lane.zMax) / 2);
    root.add(label);
  });

  for (let wave = 1; wave <= layout.waveCount; wave += 1) {
    const element = createElement("div", { className: "wave-label" }, [createElement("span", { className: "word", text: "Wave " }), document.createTextNode(String(wave))]);
    const label = new CSS2DObject(element);
    label.center.set(0.5, 1);
    label.position.set((wave - 1) * LAYOUT.column, 0, bounds.minZ - 2.4);
    root.add(label);
  }
}

// A node: the task's shape (piece and rock), an invisible box to pick it by, its label, a progress
// ring on the floor and the verdict stamps above it.
function buildNodes(root, milestone, layout) {
  for (const task of milestone.tasks) {
    const position = layout.positions.get(task.id);
    const group = new THREE.Group();
    group.position.set(position.x, 0, position.z);
    root.add(group);

    const shape = buildTaskShape({ ...task, kind: taskKind(task) });
    group.add(shape.group);

    const mesh = new THREE.Mesh(sharedGeometry.hitBox, hitMaterial);
    mesh.position.set(position.x, 0.55, position.z);
    mesh.userData.taskId = task.id;
    root.add(mesh);

    const element = createElement("div", { className: "node-label" }, [createElement("span", { className: "id", text: task.id }), createElement("span", { className: "title", text: task.title })]);
    const label = new CSS2DObject(element);
    label.center.set(0.5, 1);
    label.position.set(0, Math.max(LABEL_HEIGHT, shape.height + 0.3), -0.25);
    group.add(label);

    const ring = createProgressRing(Math.max(0.78, shape.radius + 0.22));
    group.add(ring);

    const check = createStamp("check", COLORS.check);
    const cross = createStamp("cross", COLORS.cross);
    for (const stamp of [check, cross]) {
      stamp.scale.setScalar(0.62);
      stamp.visible = false;
      root.add(stamp);
    }

    graph.nodes.set(task.id, {
      task,
      group,
      shape,
      mesh,
      label: element,
      labelObject: label,
      labelMode: "full",
      ring,
      check,
      cross,
      status: null,
      pulseStart: null,
      shakeStart: null,
      liveWork: 0,
      seam: 0,
      checkStart: null,
      crossStart: null,
      glintStart: null,
      scan: null,
    });
    graph.nodeMeshes.push(mesh);
  }
}

function buildEdges(root, milestone, layout) {
  for (const edge of milestone.edges) {
    const from = layout.positions.get(edge.from);
    const to = layout.positions.get(edge.to);
    if (!from || !to) continue;
    const half = LAYOUT.nodeWidth / 2;
    const start = new THREE.Vector3(from.x + half, from.y + 0.05, from.z);
    const end = new THREE.Vector3(to.x - half - 0.3, to.y + 0.05, to.z);
    const horizontal = Math.max(0.6, (end.x - start.x) * 0.38);
    const lift = 0.35 + Math.abs(end.z - start.z) * 0.12 + Math.max(0, end.x - start.x - LAYOUT.column) * 0.1;
    const curve = new THREE.CubicBezierCurve3(start, start.clone().add(new THREE.Vector3(horizontal, lift, 0)), end.clone().add(new THREE.Vector3(-horizontal, lift, 0)), end);

    const lineGeometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(40));
    const material = edge.redundant
      ? new THREE.LineDashedMaterial({ color: COLORS.edge, transparent: true, opacity: 0.5, dashSize: 0.3, gapSize: 0.22 })
      : new THREE.LineBasicMaterial({ color: COLORS.edge, transparent: true, opacity: 0.55 });
    const line = new THREE.Line(lineGeometry, material);
    if (edge.redundant) line.computeLineDistances();
    line.userData.edge = edge;

    const arrowMaterial = new THREE.MeshBasicMaterial({ color: COLORS.edge, transparent: true, opacity: 0.7 });
    const arrow = new THREE.Mesh(sharedGeometry.arrow, arrowMaterial);
    const tangent = curve.getTangent(1).normalize();
    arrow.position.copy(end).addScaledVector(tangent, 0.14);
    arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);

    const labelText = edge.label ?? (edge.via ? `via ${edge.via}` : null);
    let labelElement = null;
    if (labelText) {
      labelElement = createElement("div", { className: "edge-label", text: labelText });
      const label = new CSS2DObject(labelElement);
      label.position.copy(curve.getPoint(0.5));
      label.center.set(0.5, 1.1);
      root.add(label);
    }

    root.add(line, arrow);
    const record = { edge, line, material, arrow, arrowMaterial, labelElement };
    graph.edges.push(record);
    graph.edgeLines.push(line);
  }
}

// The orchestrator's platform: a soft light, slow motes, a glow that pulses when it summons.
function buildOrchestrator(root, layout) {
  const group = new THREE.Group();
  group.position.copy(layout.platform);
  const platformMaterial = new THREE.MeshStandardMaterial({ color: COLORS.platform, roughness: 0.7, metalness: 0.2 });
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(PLATFORM.radius, 1.75, 0.24, 48), platformMaterial);
  const rimMaterial = new THREE.MeshStandardMaterial({ color: COLORS.gold, emissive: COLORS.gold, emissiveIntensity: 0.25 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.03, 8, 64), rimMaterial);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = PLATFORM.top;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, layout.platform.y, 16), platformMaterial);
  column.position.y = -layout.platform.y / 2;
  const glowMaterial = new THREE.MeshBasicMaterial({ map: platformGlow, color: COLORS.gold, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), glowMaterial);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = PLATFORM.top + 0.01;
  const light = new THREE.PointLight(COLORS.gold, 5, 9, 2);
  light.position.y = 2.4;
  const figure = makeFigure("orchestrator");
  figure.position.y = PLATFORM.top;
  figure.userData.animator.play("idle");
  const caption = createElement("div", { className: "figure-label", text: "Orchestrator" });
  const captionObject = new CSS2DObject(caption);
  captionObject.center.set(0.5, 0);
  captionObject.position.set(0, -0.2, 1.8);
  group.add(platform, rim, column, glow, light, figure, captionObject);
  root.add(group);
  graph.orchestrator = { group, figure, animator: figure.userData.animator, rimMaterial, glowMaterial, light, pulseStart: null, moteBudget: 0 };
}

function rebuildGraph(milestone) {
  clearWorkers();
  if (graph.root) {
    scene.remove(graph.root);
    if (graph.orchestrator) disposeFigure(graph.orchestrator.figure);
    disposeObject(graph.root);
  }
  graph.nodes.clear();
  graph.nodeMeshes = [];
  graph.edges = [];
  graph.edgeLines = [];
  graph.orchestrator = null;
  graph.milestone = milestone;
  graph.signature = milestone ? graphSignature(milestone) : "";
  director.subjectId = null;
  director.idleShot = null;
  graph.root = new THREE.Group();
  scene.add(graph.root);
  if (!milestone || milestone.tasks.length === 0) {
    graph.layout = null;
    return;
  }
  graph.layout = computeLayout(milestone);
  buildFloor(graph.root, graph.layout);
  buildNodes(graph.root, milestone, graph.layout);
  buildEdges(graph.root, milestone, graph.layout);
  buildOrchestrator(graph.root, graph.layout);
}

// ---------------------------------------------------------------- view model

// Both modes produce the same shape: a display status per task, the workers, and what is in flight.
function viewFromRealState(state, milestone) {
  const statuses = new Map();
  const workers = [];
  const landing = new Set();
  const inFlightRows = [];
  for (const task of milestone.tasks) {
    const status = task.inFlight && task.status === "TODO" ? "BUILDING" : task.status;
    statuses.set(task.id, status);
  }
  for (const copy of state.inFlight.filter((candidate) => candidate.milestone === milestone.id)) {
    if (WORKER_ROLES.includes(copy.role)) workers.push({ taskId: copy.taskId, role: copy.role });
    if (copy.role === "landing") landing.add(copy.taskId);
    inFlightRows.push({ taskId: copy.taskId, role: copy.role, branch: copy.branch, status: statuses.get(copy.taskId) });
  }
  const qa = qaView(milestone, milestone.qa, (task) => task.qaFindings);
  if (qa?.state === "working") inFlightRows.push({ taskId: null, milestone: milestone.id, role: "qa", branch: `.evidence/${milestone.qa.runId}/${milestone.id}/qa/`, status: null });
  // The milestone verifier's walk has no live signal of its own; only the demo shows it.
  return { source: "live", statuses, workers, landing, inFlightRows, qa, check: null };
}

// The QA agent's walk over a milestone: every task in build order (waves), and the tasks where it found
// something to fix. `run` is { state: "working" | "done", … } or null.
function qaView(milestone, run, hasFinding) {
  if (!run) return null;
  const tour = [...milestone.tasks].sort((a, b) => a.wave - b.wave || a.id.localeCompare(b.id)).map((task) => task.id);
  const findings = new Set(milestone.tasks.filter(hasFinding).map((task) => task.id));
  return { state: run.state, tour, findings, count: run.findings ?? null };
}

function viewKey(view) {
  if (!view) return "";
  return JSON.stringify([view.source, [...view.statuses], view.workers, [...view.landing], view.inFlightRows, view.qa?.state ?? null, [...(view.qa?.findings ?? [])], view.check?.state ?? null]);
}

// ---------------------------------------------------------------- demo simulation

function createDemo(milestone) {
  const dependencies = new Map(milestone.tasks.map((task) => [task.id, []]));
  for (const edge of milestone.edges) dependencies.get(edge.to)?.push(edge.from);
  return {
    milestoneId: milestone.id,
    random: createRandom(app.demoSeed++),
    clock: 0,
    restartAt: null,
    // Full mode: autopilot stops a verified task at QA, and a QA dependency counts as met.
    finalPhase: milestone.mode === "light" ? "DONE" : "QA",
    order: [...milestone.tasks].sort((a, b) => a.wave - b.wave || a.id.localeCompare(b.id)),
    dependencies,
    // Only "Verify: yes" tasks get a verifier of their own (a plan without the line: full mode yes, light no).
    tasks: new Map(milestone.tasks.map((task) => [task.id, freshDemoTask({ schemaChange: task.schemaChange, verify: task.verify ?? milestone.mode !== "light" })])),
    // The milestone check, once every task is built: the milestone verifier's walk (null → working → done),
    // then the QA agent's walk (null, then { state, findings }).
    check: null,
    qa: null,
  };
}

function freshDemoTask({ schemaChange, verify }) {
  return { phase: "TODO", startedAt: null, until: null, duration: 0, waitingSince: 0, reworked: false, schemaChange, verify, acCount: 3 + ((schemaChange ? 2 : 0) + (verify ? 1 : 0)), failedAc: null };
}

// Built and committed: a task that waits for the milestone check, or one that passed its own verifier.
function demoSettled(demo, phase) {
  return phase === demo.finalPhase || phase === "COMMITTED";
}

function between(random, low, high) {
  return low + random() * (high - low);
}

// A step's clock starts when its worker arrives at the task, so the work itself is what takes time.
function beginDemoPhase(demo, taskState, phase) {
  taskState.phase = phase;
  taskState.startedAt = null;
  taskState.until = null;
  taskState.waitingSince = demo.clock;
  const [low, high] = DEMO_STEP_SECONDS[phase] ?? [0, 0];
  taskState.duration = between(demo.random, low, high);
  if (phase === "LANDING") startDemoClock(demo, taskState);
}

function startDemoClock(demo, taskState) {
  taskState.startedAt = demo.clock;
  taskState.until = demo.clock + taskState.duration;
}

function advanceDemoTask(demo, taskState) {
  // Built: a Verify: yes task goes to its verifier; every other task is committed and waits for the milestone check.
  if (taskState.phase === "BUILDING") beginDemoPhase(demo, taskState, taskState.verify ? "REVIEW" : "LANDING");
  else if (taskState.phase === "REVIEW") {
    if (!taskState.reworked && demo.random() < 0.25) {
      taskState.reworked = true;
      taskState.failedAc = 1 + Math.floor(demo.random() * taskState.acCount);
      beginDemoPhase(demo, taskState, "REWORK");
    } else beginDemoPhase(demo, taskState, "LANDING");
  } else if (taskState.phase === "REWORK") beginDemoPhase(demo, taskState, "REVIEW");
  else if (taskState.phase === "LANDING") {
    const checked = taskState.verify || demo.check?.state === "done";
    taskState.phase = checked ? demo.finalPhase : "COMMITTED";
    taskState.until = null;
    taskState.startedAt = null;
  }
}

function stepDemo(demo, deltaSeconds) {
  demo.clock += deltaSeconds;
  let changed = false;

  for (const taskState of demo.tasks.values()) {
    if (taskState.until !== null && demo.clock >= taskState.until) {
      advanceDemoTask(demo, taskState);
      changed = true;
    } else if (taskState.until === null && ACTIVE_STATUSES.has(taskState.phase) && demo.clock - taskState.waitingSince > DEMO_ARRIVAL_TIMEOUT) {
      startDemoClock(demo, taskState);
    }
  }

  // Start every ready task up to the agent limit; only one task at a time may change the schema.
  const states = [...demo.tasks.values()];
  let activeCount = states.filter((taskState) => ACTIVE_STATUSES.has(taskState.phase)).length;
  let schemaBusy = states.some((taskState) => taskState.schemaChange && (ACTIVE_STATUSES.has(taskState.phase) || taskState.phase === "LANDING"));
  for (const task of demo.order) {
    if (activeCount >= app.agentsLimit) break;
    const taskState = demo.tasks.get(task.id);
    if (taskState.phase !== "TODO") continue;
    const ready = demo.dependencies.get(task.id).every((dependencyId) => demoSettled(demo, demo.tasks.get(dependencyId).phase));
    if (!ready || (taskState.schemaChange && schemaBusy)) continue;
    beginDemoPhase(demo, taskState, "BUILDING");
    activeCount += 1;
    if (taskState.schemaChange) schemaBusy = true;
    changed = true;
  }

  // Every task built and committed: the milestone check starts with the milestone verifier's walk.
  if (!demo.check && states.every((taskState) => demoSettled(demo, taskState.phase))) {
    demo.check = { state: "working" };
    changed = true;
  }

  if (demo.check?.state === "done" && states.every((taskState) => taskState.phase === demo.finalPhase)) {
    // Every task is finished: the QA agent walks the milestone, finds one thing to fix, and approves.
    if (!demo.qa) {
      const pick = demo.order[Math.min(demo.order.length - 1, Math.floor(demo.order.length * between(demo.random, 0.35, 0.7)))];
      demo.qa = { state: "working", findings: new Set(pick ? [pick.id] : []) };
      changed = true;
    } else if (demo.qa.state === "done") {
      if (demo.restartAt === null) demo.restartAt = demo.clock + 6;
      if (demo.clock >= demo.restartAt) {
        for (const taskState of demo.tasks.values()) Object.assign(taskState, freshDemoTask(taskState));
        demo.restartAt = null;
        demo.check = null;
        demo.qa = null;
        changed = true;
      }
    }
  }
  return changed;
}

const DEMO_ROLE_BY_PHASE = { BUILDING: "implementer", REVIEW: "verifier", REWORK: "reworker", LANDING: "landing" };

function viewFromDemo(demo) {
  const statuses = new Map();
  const workers = [];
  const landing = new Set();
  const inFlightRows = [];
  for (const task of demo.order) {
    const taskState = demo.tasks.get(task.id);
    const { phase } = taskState;
    // Committed without its own verifier, it shows as "in review" until the milestone check passes.
    const landedAs = taskState.verify || demo.check?.state === "done" ? "QA" : "REVIEW";
    statuses.set(task.id, phase === "LANDING" ? landedAs : phase === "COMMITTED" ? "REVIEW" : phase);
    const role = DEMO_ROLE_BY_PHASE[phase];
    if (!role) continue;
    if (role === "landing") landing.add(task.id);
    else workers.push({ taskId: task.id, role });
    inFlightRows.push({ taskId: task.id, role, branch: `task/${task.id} (simulated)`, status: statuses.get(task.id) });
  }
  const milestone = currentMilestone();
  const qa = demo.qa && milestone ? qaView(milestone, demo.qa, (task) => demo.qa.findings.has(task.id)) : null;
  if (qa?.state === "working") inFlightRows.push({ taskId: null, milestone: demo.milestoneId, role: "qa", branch: "milestone check (simulated)", status: null });
  const check = demo.check?.state === "working" ? { state: "working", tour: demo.order.map((task) => task.id) } : null;
  if (check) inFlightRows.push({ taskId: null, milestone: demo.milestoneId, role: "verifier", branch: "milestone check: the milestone verifier (simulated)", status: null });
  return { source: "demo", statuses, workers, landing, inFlightRows, qa, check };
}

// The milestone verifier finished its walk: every committed task passed the milestone check, and the QA agent comes next.
function demoCheckDone() {
  const demo = app.mode === "demo" ? app.demo : null;
  if (!demo?.check || demo.check.state === "done") return;
  demo.check.state = "done";
  for (const taskState of demo.tasks.values()) if (taskState.phase === "COMMITTED") taskState.phase = demo.finalPhase;
  applyView(viewFromDemo(demo));
}

// The QA agent reported a finding: in the demo the task goes back to rework, and is verified again.
function demoQaFinding(taskId) {
  if (app.mode !== "demo" || !app.demo?.qa) return;
  const taskState = app.demo.tasks.get(taskId);
  if (!taskState) return;
  taskState.reworked = true;
  taskState.failedAc = null;
  beginDemoPhase(app.demo, taskState, "REWORK");
  applyView(viewFromDemo(app.demo));
}

// Whether the QA walk may end: live, when QA.md is written; in the demo, when the finding is fixed.
function qaFinished() {
  if (app.mode === "demo") {
    const demo = app.demo;
    if (!demo?.qa) return true;
    const allFinal = [...demo.tasks.values()].every((taskState) => taskState.phase === demo.finalPhase);
    if (allFinal && demo.qa.state !== "done") {
      demo.qa.state = "done";
      applyView(viewFromDemo(demo));
    }
    return allFinal;
  }
  return app.view?.qa?.state !== "working";
}

// A worker reached its task: in the demo, that is when the step's clock starts.
function workerArrived(worker) {
  if (app.mode !== "demo" || !app.demo) return;
  const taskState = app.demo.tasks.get(worker.taskId);
  if (taskState && taskState.until === null && DEMO_ROLE_BY_PHASE[taskState.phase] === worker.role) startDemoClock(app.demo, taskState);
}

// How far the current step of a task is, 0 to 1. Live mode approaches LIVE_REVEAL.limit while a worker works.
function stepProgress(node) {
  if (app.mode === "demo" && app.demo) {
    const taskState = app.demo.tasks.get(node.task.id);
    if (!taskState || taskState.until === null || taskState.startedAt === null) return 0;
    return THREE.MathUtils.clamp((app.demo.clock - taskState.startedAt) / Math.max(0.01, taskState.until - taskState.startedAt), 0, 1);
  }
  return LIVE_REVEAL.limit * (1 - Math.exp(-node.liveWork / LIVE_REVEAL.seconds));
}

function liveWorkForProgress(progress) {
  return -LIVE_REVEAL.seconds * Math.log(1 - progress / LIVE_REVEAL.limit);
}

// ---------------------------------------------------------------- applying a view to the scene

function applyView(view, { instant = false } = {}) {
  app.view = view;
  const firstPaint = [...graph.nodes.values()].every((node) => node.status === null);
  const animate = !firstPaint && !instant && !reducedMotion;
  for (const [taskId, node] of graph.nodes) {
    const status = view.statuses.get(taskId) ?? "TODO";
    if (node.status !== status) {
      changeNodeStatus(node, node.status, status, animate);
      node.status = status;
    }
  }
  syncWorkers(view, instant || firstPaint);
  syncLandingMarkers(view);
  updateHighlights();
  renderPanel();
}

function changeNodeStatus(node, previous, status, animate) {
  const { shape } = node;
  const now = clockNow();
  styleShape(shape, status, STATUS[status].color, environment);
  if (animate) node.pulseStart = now;
  if (status === "TODO") {
    setVisibleFragments(shape, shape.fragments.length);
    Object.assign(node, { seam: 0, liveWork: 0, checkStart: null, crossStart: null, glintStart: null });
  }
  if (status === "BUILDING" && previous !== "BUILDING") {
    // A task already being built when the page opens shows some of its piece.
    node.liveWork = animate || previous ? 0 : liveWorkForProgress(0.35);
    if (!previous || previous === "TODO") setVisibleFragments(shape, shape.fragments.length);
  }
  if (["REVIEW", "REWORK", "QA", "DONE"].includes(status)) {
    if (animate) burstFragments(node);
    else setVisibleFragments(shape, 0);
  }
  if (status === "REVIEW" || status === "REWORK") node.liveWork = 0;
  if (status === "REWORK") {
    node.crossStart = animate ? now : null;
    if (!animate) node.seam = 1;
  }
  const passed = status === "QA" || status === "DONE";
  if (passed && previous !== "QA" && previous !== "DONE") {
    node.checkStart = animate ? now : -Infinity;
    node.glintStart = animate ? now : null;
  }
  if (!passed) node.checkStart = null;
}

// ---------------------------------------------------------------- task work effects

function nodeCenter(node) {
  return node.group.position;
}

function contactPoint(node, worker, height) {
  const toWorker = new THREE.Vector3().subVectors(worker.figure.position, nodeCenter(node)).setY(0).normalize();
  return nodeCenter(node).clone().addScaledVector(toWorker, node.shape.radius * 0.85).setY(height);
}

// Knocks one fragment of rough rock off the task and throws it as a chip.
function knockFragment(node, awayFrom) {
  const fragment = nextFragment(node.shape);
  if (!fragment) return;
  const worldPosition = fragment.position.clone().add(nodeCenter(node));
  if (!reducedMotion) {
    const outward = fragment.position.clone().setY(0);
    if (outward.lengthSq() < 0.001) outward.set(effectRandom() - 0.5, 0, effectRandom() - 0.5);
    outward.normalize();
    if (awayFrom) outward.addScaledVector(new THREE.Vector3().subVectors(nodeCenter(node), awayFrom).setY(0).normalize(), 0.6).normalize();
    const velocity = outward.multiplyScalar(1.3 + effectRandom() * 1.2);
    velocity.y = 2.0 + effectRandom() * 1.6;
    effects.chip({ position: worldPosition, velocity, quaternion: fragment.quaternion, scale: fragment.scale, color: node.shape.rockMaterial.color });
  }
  setVisibleFragments(node.shape, node.shape.visibleFragments - 1);
}

function burstFragments(node) {
  while (node.shape.visibleFragments > 0) knockFragment(node, null);
}

function fragmentTarget(node) {
  const count = node.shape.fragments.length;
  if (node.status === "TODO") return count;
  if (node.status === "BLOCKED") return node.shape.visibleFragments;
  if (node.status === "BUILDING") return Math.ceil(count * (1 - stepProgress(node)));
  return 0;
}

// The builder's blow: sparks at the contact point and the rock that is due comes off (one fragment
// ahead of the progress at most, so the reveal keeps pace with the work).
function hammerHit(worker) {
  const node = graph.nodes.get(worker.taskId);
  if (!node || node.status !== "BUILDING") return;
  app.hits += 1;
  const contact = contactPoint(node, worker, Math.min(0.55, node.shape.height * 0.6));
  effects.emit({ position: contact, count: 14, color: COLORS.spark, speed: 3.2, spread: 0.9, direction: new THREE.Vector3().subVectors(worker.figure.position, contact).setY(0.4).normalize(), up: 1.2, life: [0.25, 0.55], size: [0.05, 0.09], gravity: -7, drag: 1.2 });
  const due = Math.min(5, node.shape.visibleFragments - fragmentTarget(node) + 1);
  for (let index = 0; index < due; index += 1) knockFragment(node, worker.figure.position);
  node.shakeStart = clockNow();
}

// The reworker's tap: small coral sparks on the seam.
function reworkTap(worker) {
  const node = graph.nodes.get(worker.taskId);
  if (!node || node.status !== "REWORK") return;
  const contact = contactPoint(node, worker, node.shape.height * 0.5);
  effects.emit({ position: contact, count: 7, color: "#FCA5A5", speed: 2, spread: 1, up: 0.8, life: [0.2, 0.45], size: [0.04, 0.07], gravity: -5, drag: 1.5 });
  node.shakeStart = clockNow();
}

// ---------------------------------------------------------------- workers: places

function platformCenter() {
  const group = graph.orchestrator?.group;
  return (group ? group.position.clone() : graph.layout.platform.clone()).add(new THREE.Vector3(0, PLATFORM.top, 0));
}

function platformOffset(angle, radius) {
  return new THREE.Vector3(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
}

function taskPosition(taskId) {
  const position = graph.layout.positions.get(taskId);
  return new THREE.Vector3(position.x, 0, position.z);
}

function spotFor(taskId, offset) {
  return taskPosition(taskId).add(new THREE.Vector3(offset.x, 0, offset.z));
}

function yawTowards(from, to) {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

function faceYaw(taskId, spot) {
  return yawTowards(spot, spotFor(taskId, FACE_POINT));
}

// The run follows the corridor between waves, so a worker does not cut through other tasks. Each
// worker keeps its own lane in the corridor, so runners do not overlap; the lanes lie to the left of
// where workers stand at their tasks, so a runner passes behind them and not through them.
function runPath(from, taskId, spot, lane = 0) {
  const corridorX = taskPosition(taskId).x + WORK_SPOT.x - RUN_LANES.clearance + lane * RUN_LANES.spacing;
  return [from.clone(), new THREE.Vector3(corridorX, 0, from.z), new THREE.Vector3(corridorX, 0, spot.z), spot.clone()];
}

function pathLength(path) {
  let length = 0;
  for (let index = 1; index < path.length; index += 1) length += path[index].distanceTo(path[index - 1]);
  return length;
}

// Position and heading at a distance along a path.
function pointOnPath(path, distance) {
  let left = distance;
  for (let index = 1; index < path.length; index += 1) {
    const segment = path[index].distanceTo(path[index - 1]);
    if (left <= segment || index === path.length - 1) {
      const share = segment > 0 ? Math.min(1, left / segment) : 1;
      return { position: path[index - 1].clone().lerp(path[index], share), yaw: segment > 0.001 ? yawTowards(path[index - 1], path[index]) : null };
    }
    left -= segment;
  }
  return { position: path[path.length - 1].clone(), yaw: null };
}

// A thrown body that rises by `rise`, then falls `drop` below where it started, in `seconds`:
// the upward speed at takeoff and the gravity that make it so.
function leapArc(drop, rise, seconds) {
  const gravity = ((Math.sqrt(2 * rise) + Math.sqrt(2 * (rise + drop))) / seconds) ** 2;
  return { gravity, speed: Math.sqrt(2 * gravity * rise) };
}

function turnTowards(figure, yaw, deltaSeconds, rate = 10) {
  if (yaw === null) return;
  let difference = yaw - figure.rotation.y;
  difference = Math.atan2(Math.sin(difference), Math.cos(difference));
  figure.rotation.y += difference * Math.min(1, deltaSeconds * rate);
}

// ---------------------------------------------------------------- workers: life cycle

// queued → summoned → steppingOut → crouching → jumping → landing → running → working → (verdict) → leaving → dissolving.
// A verifier whose check failed waits beside the task while the reworker fixes it, then looks again.
const TRAVEL_STATES = new Set(["queued", "summoned", "steppingOut", "crouching", "jumping", "landing", "running", "walking"]);
const GONE_STATES = new Set(["leaving", "dissolving"]);

function createWorker(taskId, role, direct, spotOffset = WORK_SPOT) {
  const figure = makeFigure(role);
  const animator = figure.userData.animator;
  graph.workerRoot.add(figure);

  const beamGeometry = new THREE.BufferGeometry();
  beamGeometry.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
  beamGeometry.setAttribute("lineDistance", new THREE.Float32BufferAttribute([0, 0], 1));
  const beam = new THREE.Line(beamGeometry, new THREE.LineDashedMaterial({ color: ROLES[role].body, transparent: true, opacity: 0.55, dashSize: 0.45, gapSize: 0.35 }));
  beam.frustumCulled = false;
  beam.visible = false;
  graph.workerRoot.add(beam);

  const spot = spotFor(taskId, spotOffset);
  const worker = { id: nextWorkerId++, taskId, role, figure, animator, beam, rig: null, state: null, stateTime: 0, slot: null, path: null, travelled: 0, spot, yaw: faceYaw(taskId, spot), linger: false, afterWalk: null, from: null, to: null, leap: null, eventAt: app.lifeTime };
  graph.workers.set(worker.id, worker);
  if (direct) placeAtWork(worker);
  else {
    figure.visible = false;
    animator.setToolShown(0);
    enterState(worker, "queued");
  }
  return worker;
}

function placeAtWork(worker) {
  worker.figure.visible = true;
  worker.figure.position.copy(worker.spot);
  worker.figure.rotation.y = worker.yaw;
  worker.figure.scale.setScalar(1);
  worker.animator.setOpacity(1);
  worker.animator.setToolShown(1);
  enterState(worker, "working");
}

function claimSlot(worker) {
  const others = [...graph.workers.values()];
  if (others.some((other) => other.state === "summoned" && other.stateTime < SUMMON_GAP)) return false;
  const used = new Set(others.filter((other) => other.slot !== null).map((other) => other.slot));
  const free = SUMMON_SLOT_ANGLES.findIndex((angle, index) => !used.has(index));
  if (free < 0) return false;
  worker.slot = free;
  return true;
}

function enterState(worker, state, options = {}) {
  const { animator } = worker;
  worker.state = state;
  worker.stateTime = 0;
  // The moments the follow camera cares about: a summon, an arrival, a verdict.
  if (state === "summoned" || state === "working" || state === "verdict") worker.eventAt = app.lifeTime;
  switch (state) {
    case "queued":
      animator.play("idle");
      break;
    case "summoned": {
      worker.figure.visible = true;
      animator.setOpacity(0);
      animator.play("idle");
      orchestratorSummon();
      say("orchestrator", summonLine(worker));
      if (!reducedMotion) {
        effects.column({ anchor: platformCenter, offset: platformOffset(SUMMON_SLOT_ANGLES[worker.slot], PLATFORM.slotRadius), color: COLORS.gold, radius: 0.36, height: 3.2, duration: LIFE.summon + 0.2, motes: 40 });
      }
      break;
    }
    case "steppingOut":
      animator.play("walk");
      break;
    case "crouching":
      // Where it will land is known from here on, so the camera can look ahead of the leap.
      worker.to = platformCenter().add(platformOffset(SUMMON_SLOT_ANGLES[worker.slot], PLATFORM.landingReach)).setY(0);
      animator.play("crouch", { duration: LIFE.crouch });
      break;
    case "jumping": {
      worker.from = worker.figure.position.clone();
      worker.leap = leapArc(worker.from.y, LIFE.jumpRise, LIFE.jump);
      worker.slot = null;
      animator.play("jump", { duration: LIFE.jump });
      break;
    }
    case "landing": {
      animator.play("land", { duration: LIFE.land });
      effects.emit({ position: worker.figure.position.clone().setY(0.05), count: 12, color: "#CBD5E1", speed: 1.4, spread: 0.3, direction: new THREE.Vector3(1, 0, 0), up: 0.3, life: [0.3, 0.6], size: [0.05, 0.09], drag: 2.5, alpha: 0.5, radius: 0.2, swirl: 9 });
      break;
    }
    case "running":
      worker.path = runPath(worker.figure.position, worker.taskId, worker.spot, (worker.id % 3) - 1);
      worker.travelled = 0;
      animator.play("run");
      break;
    case "working":
      worker.figure.position.copy(worker.spot);
      worker.yaw = faceYaw(worker.taskId, worker.spot);
      animator.play("work");
      if (worker.role === "verifier" || worker.role === "qa") showScanRig(worker, true);
      if (worker.role === "qa") {
        worker.thrown = 0;
        animator.setAntenna("steady");
      }
      say(worker, workLine(worker));
      workerArrived(worker);
      break;
    case "alert":
      // The QA agent found something: a start, and a marker over the task.
      showScanRig(worker, false);
      animator.play("alert", { duration: QA_LOOK.alertSeconds });
      animator.setAntenna("blink");
      say(worker, app.mode === "demo" ? `Found one: ${shortTitle(worker.taskId)}` : `Found one in ${worker.taskId}`);
      showQaMarker(worker.taskId);
      if (!reducedMotion) effects.emit({ position: nodeCenter(graph.nodes.get(worker.taskId)).add(new THREE.Vector3(0, 0.7, 0)), count: 14, color: COLORS.cross, speed: 1.1, spread: 1, life: [0.3, 0.6], size: [0.05, 0.08], alpha: 0.9 });
      break;
    case "verdict":
      worker.linger = Boolean(options.linger);
      showScanRig(worker, false);
      animator.play(options.passed ? "approve" : "refuse", { duration: LIFE.verdict });
      if (worker.role === "qa") animator.setAntenna(options.passed ? "steady" : "blink");
      say(worker, verdictLine(worker, options.passed));
      break;
    case "walking":
      if (worker.role === "qa") animator.setAntenna("off");
      // The QA agent walks from task to task around the others, along the same lanes as a run.
      worker.path = options.routed ? runPath(worker.figure.position, worker.taskId, options.to, 0) : [worker.figure.position.clone(), options.to.clone()];
      worker.travelled = 0;
      worker.afterWalk = options.then;
      animator.play("walk");
      break;
    case "waiting":
      showScanRig(worker, false);
      animator.play("idle");
      break;
    case "leaving": {
      showScanRig(worker, false);
      animator.setAntenna("off");
      say(worker, leavingLine(worker));
      const away = new THREE.Vector3().subVectors(worker.figure.position, taskPosition(worker.taskId)).setY(0).normalize();
      worker.path = [worker.figure.position.clone(), worker.figure.position.clone().addScaledVector(away, LIFE.leaveDistance)];
      worker.travelled = 0;
      worker.slot = null;
      animator.play("walk");
      break;
    }
    case "dissolving":
      animator.play("idle");
      worker.beam.visible = false;
      if (!reducedMotion) {
        const position = worker.figure.position.clone().setY(0);
        effects.column({ anchor: () => position, offset: new THREE.Vector3(), color: ROLES[worker.role].body, radius: 0.34, height: 2.4, duration: LIFE.dissolve + 0.15, motes: 26 });
      }
      break;
    default:
      break;
  }
}

function removeWorker(worker) {
  graph.workerRoot.remove(worker.figure, worker.beam);
  if (worker.rig) {
    graph.workerRoot.remove(worker.rig.group, worker.rig.beam);
    disposeObject(worker.rig.group);
    disposeObject(worker.rig.beam);
    const node = graph.nodes.get(worker.taskId);
    if (node) node.scan = null;
  }
  disposeFigure(worker.figure);
  disposeObject(worker.figure);
  disposeObject(worker.beam);
  graph.workers.delete(worker.id);
  if (worker.role === "qa") clearQaMarkers();
}

function clearWorkers() {
  for (const worker of [...graph.workers.values()]) removeWorker(worker);
  for (const marker of graph.landingMarkers.values()) {
    graph.workerRoot.remove(marker);
    disposeObject(marker);
  }
  graph.landingMarkers.clear();
  clearQaMarkers();
  clearThrows();
  for (const entry of [...graph.talk]) dropTalk(entry);
  effects.clear();
}

function activeWorkersFor(taskId) {
  return [...graph.workers.values()].filter((worker) => worker.taskId === taskId && !GONE_STATES.has(worker.state));
}

// What a verifier does when its check ends: nod for a pass, shake its head for a fail.
function verdictFor(taskId) {
  const status = app.view?.statuses.get(taskId);
  if (status === "REWORK") return { passed: false };
  if (status === "QA" || status === "DONE") return { passed: true };
  return null;
}

function syncWorkers(view, instant) {
  if (!graph.layout) return;
  const wanted = new Map(view.workers.map((worker) => [worker.taskId, worker.role]));
  const direct = instant || reducedMotion;

  for (const worker of [...graph.workers.values()]) {
    if (GONE_STATES.has(worker.state) || worker.state === "verdict" || worker.role === "qa" || worker.walker) continue;
    const wantedRole = wanted.get(worker.taskId);
    if (wantedRole === worker.role) {
      if (worker.state === "waiting" || (worker.state === "walking" && worker.afterWalk === "waiting")) {
        if (direct) placeAtWork(worker);
        else enterState(worker, "walking", { to: worker.spot, then: "working" });
      }
      continue;
    }
    // A verifier waiting beside its task stays while the reworker is there.
    if (worker.role === "verifier" && wantedRole === "reworker" && (worker.state === "waiting" || worker.afterWalk === "waiting")) continue;
    if (direct) {
      removeWorker(worker);
      continue;
    }
    const verdict = worker.role === "verifier" && worker.state === "working" ? verdictFor(worker.taskId) : null;
    if (verdict) enterState(worker, "verdict", { passed: verdict.passed, linger: !verdict.passed });
    else enterState(worker, "leaving");
  }

  for (const [taskId, role] of wanted) {
    if (activeWorkersFor(taskId).some((worker) => worker.role === role && !worker.walker)) continue;
    createWorker(taskId, role, direct);
  }
  syncCheck(view, direct);
  syncQa(view, direct);
}

// ---------------------------------------------------------------- the milestone verifier's walk (demo)

function checkWorker() {
  return [...graph.workers.values()].find((worker) => worker.walker === "check" && !GONE_STATES.has(worker.state)) ?? null;
}

// When every task is built, one verifier walks the milestone once: the milestone check's first half.
function syncCheck(view, direct) {
  if (view.check?.state !== "working" || checkWorker()) return;
  if (!view.check.tour.length) {
    demoCheckDone();
    return;
  }
  const created = createWorker(view.check.tour[0], "verifier", direct, QA_SPOT);
  Object.assign(created, { walker: "check", tourIndex: 0 });
}

function checkNext(worker) {
  hideScanRig(worker);
  const tour = app.view?.check?.tour ?? [];
  const index = worker.tourIndex + 1;
  if (index >= tour.length) {
    enterState(worker, "verdict", { passed: true });
    demoCheckDone();
    return;
  }
  worker.tourIndex = index;
  worker.taskId = tour[index];
  worker.spot = spotFor(worker.taskId, QA_SPOT);
  worker.yaw = faceYaw(worker.taskId, worker.spot);
  if (reducedMotion) placeAtWork(worker);
  else enterState(worker, "walking", { to: worker.spot, then: "working", routed: true });
}

// ---------------------------------------------------------------- the QA agent

function qaWorker() {
  return [...graph.workers.values()].find((worker) => worker.role === "qa" && !GONE_STATES.has(worker.state)) ?? null;
}

// One QA agent per milestone check: it appears while the QA run works and walks the tour task by task.
function syncQa(view, direct) {
  const worker = qaWorker();
  if (view.qa?.state === "working") {
    if (worker) worker.finishing = false;
    else if (view.qa.tour.length) {
      const created = createWorker(view.qa.tour[0], "qa", direct, QA_SPOT);
      Object.assign(created, { tourIndex: 0, alerted: new Set(), finishing: false });
    }
  } else if (worker) worker.finishing = true;
}

function hideScanRig(worker) {
  if (!worker.rig) return;
  graph.workerRoot.remove(worker.rig.group, worker.rig.beam);
  disposeObject(worker.rig.group);
  disposeObject(worker.rig.beam);
  worker.rig = null;
  const node = graph.nodes.get(worker.taskId);
  if (node) node.scan = null;
}

// After looking at a task: on to the next one, another lap while the run still works, or the end.
function qaNext(worker) {
  hideScanRig(worker);
  const tour = app.view?.qa?.tour ?? [];
  let index = worker.tourIndex + 1;
  if (index >= tour.length || worker.finishing) {
    if (worker.finishing || qaFinished()) {
      enterState(worker, "verdict", { passed: true });
      return;
    }
    if (app.mode === "demo") {
      // The finding is still being fixed: wait beside the last task until it is.
      worker.awaitingFix = true;
      enterState(worker, "waiting");
      return;
    }
    index = 0;
  }
  worker.tourIndex = index;
  worker.taskId = tour[index];
  worker.spot = spotFor(worker.taskId, QA_SPOT);
  worker.yaw = faceYaw(worker.taskId, worker.spot);
  if (reducedMotion) placeAtWork(worker);
  else enterState(worker, "walking", { to: worker.spot, then: "working", routed: true });
}

function updateQaLook(worker) {
  const findings = app.view?.qa?.findings ?? new Set();
  if (!reducedMotion && worker.thrown < THROWS.perTask && worker.stateTime >= THROWS.start + worker.thrown * THROWS.every) {
    // The last card at a task with a finding is the one that sticks; live, it says only that there is a finding.
    const sticks = findings.has(worker.taskId) && !worker.alerted.has(worker.taskId) && worker.thrown === THROWS.perTask - 1;
    const label = sticks && app.mode !== "demo" ? "✕ finding" : TRY_INPUTS[(worker.labelIndex = (worker.labelIndex ?? worker.id * 5) + 1) % TRY_INPUTS.length];
    throwInput(worker, label, sticks);
    if (app.mode === "demo" && worker.thrown === 1) say(worker, `Trying ${label}…`);
    worker.thrown += 1;
  }
  if (!reducedMotion && worker.animator.consumeHit()) {
    // A glint in the lens at the middle of each sweep.
    effects.emit({ position: worker.animator.emitterPosition(new THREE.Vector3()), count: 6, color: ROLES.qa.accent, speed: 0.5, spread: 1, life: [0.2, 0.45], size: [0.04, 0.07], alpha: 0.95 });
  }
  const lookFor = worker.animator.ownClip ? Math.max(QA_LOOK.seconds, worker.animator.cycleSeconds()) : QA_LOOK.seconds;
  if (worker.stateTime < lookFor) return;
  if (findings.has(worker.taskId) && !worker.alerted.has(worker.taskId)) {
    worker.alerted.add(worker.taskId);
    enterState(worker, "alert");
    return;
  }
  qaNext(worker);
}

function showQaMarker(taskId) {
  if (graph.qaMarkers.has(taskId)) return;
  const node = graph.nodes.get(taskId);
  if (!node) return;
  const marker = new THREE.Mesh(sharedGeometry.marker, new THREE.MeshStandardMaterial({ color: COLORS.cross, emissive: COLORS.cross, emissiveIntensity: 0.5 }));
  marker.rotation.x = Math.PI;
  const center = nodeCenter(node);
  marker.position.set(center.x, node.shape.height + 0.95, center.z);
  marker.userData.baseY = marker.position.y;
  graph.workerRoot.add(marker);
  graph.qaMarkers.set(taskId, marker);
}

function clearQaMarkers() {
  for (const marker of graph.qaMarkers.values()) {
    graph.workerRoot.remove(marker);
    disposeObject(marker);
  }
  graph.qaMarkers.clear();
}

function showScanRig(worker, visible) {
  const node = graph.nodes.get(worker.taskId);
  if (!node) return;
  if (visible && !worker.rig) {
    worker.rig = createScanRig(ROLES[worker.role].body, node.shape.radius * 2 + 0.36, node.shape.height + 0.12);
    worker.rig.group.position.copy(nodeCenter(node));
    graph.workerRoot.add(worker.rig.group, worker.rig.beam);
  }
  if (worker.rig) {
    worker.rig.group.visible = visible && !reducedMotion;
    worker.rig.beam.visible = visible && !reducedMotion;
  }
  if (!visible) node.scan = null;
}

function updateScan(worker) {
  const node = graph.nodes.get(worker.taskId);
  const { rig } = worker;
  if (!node || !rig || reducedMotion) return;
  // The sweep follows the verifier's work cycle: down and up once per cycle, at least every 1.6 s.
  const period = Math.min(1.6, worker.animator.cycleSeconds());
  const phase = (worker.stateTime % period) / period;
  const y = 0.03 + (rig.height - 0.03) * (0.5 + 0.5 * Math.cos(phase * Math.PI * 2));
  rig.plane.position.y = y;
  rig.ticks.forEach((tick) => (tick.material.opacity = 0.25 + 0.75 * Math.max(0, 1 - Math.abs(tick.position.y - y) / 0.12)));
  node.scan = { y };

  const emitter = worker.animator.emitterPosition(new THREE.Vector3());
  const center = nodeCenter(node);
  const half = rig.size / 2;
  const toWorker = new THREE.Vector3().subVectors(worker.figure.position, center).setY(0).normalize();
  const side = new THREE.Vector3(-toWorker.z, 0, toWorker.x).multiplyScalar(half);
  const edge = center.clone().addScaledVector(toWorker, half * 0.9).setY(y);
  const positions = rig.beam.geometry.attributes.position;
  positions.setXYZ(0, emitter.x, emitter.y, emitter.z);
  positions.setXYZ(1, edge.x + side.x, y, edge.z + side.z);
  positions.setXYZ(2, edge.x - side.x, y, edge.z - side.z);
  positions.needsUpdate = true;
}

// ---------------------------------------------------------------- the QA agent's thrown inputs

const inputTextures = new Map();

// A small card with the input on it, in the QA agent's colours (coral for the one that found something).
function inputTexture(label, tone) {
  const key = `${tone}:${label}`;
  if (inputTextures.has(key)) return inputTextures.get(key);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const context = canvas.getContext("2d");
  const edge = tone === "hit" ? COLORS.cross : ROLES.qa.accent;
  context.fillStyle = "rgba(30, 16, 48, 0.92)";
  context.strokeStyle = edge;
  context.lineWidth = 6;
  context.beginPath();
  context.roundRect(6, 6, 244, 84, 22);
  context.fill();
  context.stroke();
  context.fillStyle = "#F8F5EE";
  context.font = "600 40px ui-monospace, SFMono-Regular, Menlo, monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(label, 128, 50, 224);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  inputTextures.set(key, texture);
  return texture;
}

function throwInput(worker, label, sticks) {
  if (reducedMotion || graph.throws.length >= THROWS.max) return;
  const node = graph.nodes.get(worker.taskId);
  if (!node) return;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: inputTexture(label, "try"), transparent: true, depthWrite: false }));
  sprite.scale.set(0.66, 0.25, 1);
  sprite.renderOrder = 6;
  const from = worker.animator.otherHandPosition(new THREE.Vector3());
  const center = nodeCenter(node);
  const to = center.clone().setY(node.shape.height * 0.7 + 0.2);
  to.x += (effectRandom() - 0.5) * 0.5;
  to.z += (effectRandom() - 0.5) * 0.3;
  sprite.position.copy(from);
  graph.workerRoot.add(sprite);
  graph.throws.push({ sprite, label, from, to, time: 0, sticks, phase: "flying", velocity: new THREE.Vector3() });
}

// In flight on an arc; at the task, it bounces off (the input was handled) or sticks with a coral spark.
function updateThrows(deltaSeconds) {
  for (const card of [...graph.throws]) {
    card.time += deltaSeconds;
    const { sprite } = card;
    if (card.phase === "flying") {
      const share = Math.min(1, card.time / THROWS.flight);
      sprite.position.lerpVectors(card.from, card.to, share);
      sprite.position.y += Math.sin(share * Math.PI) * 0.8;
      if (share < 1) continue;
      card.time = 0;
      if (card.sticks) {
        card.phase = "stuck";
        sprite.material.map = inputTexture(card.label, "hit");
        sprite.material.needsUpdate = true;
        effects.emit({ position: card.to.clone(), count: 16, color: COLORS.cross, speed: 1.3, spread: 1, life: [0.3, 0.6], size: [0.05, 0.08], alpha: 0.95 });
      } else {
        card.phase = "bounce";
        card.velocity.set((effectRandom() - 0.5) * 1.2, 1.5, (effectRandom() - 0.5) * 1.2);
        effects.emit({ position: card.to.clone(), count: 5, color: ROLES.qa.accent, speed: 0.6, spread: 1, life: [0.2, 0.4], size: [0.03, 0.05], alpha: 0.8 });
      }
    } else if (card.phase === "bounce") {
      card.velocity.y -= 5 * deltaSeconds;
      sprite.position.addScaledVector(card.velocity, deltaSeconds);
      sprite.material.opacity = Math.max(0, 1 - card.time / THROWS.bounce);
      if (card.time >= THROWS.bounce) dropThrow(card);
    } else if (card.phase === "stuck") {
      sprite.material.opacity = 1 - THREE.MathUtils.smoothstep(card.time, THROWS.stuck - 0.4, THROWS.stuck);
      if (card.time >= THROWS.stuck) dropThrow(card);
    }
  }
}

function dropThrow(card) {
  graph.workerRoot.remove(card.sprite);
  card.sprite.material.dispose();
  graph.throws = graph.throws.filter((other) => other !== card);
}

function clearThrows() {
  for (const card of [...graph.throws]) dropThrow(card);
}

// ---------------------------------------------------------------- talk: what the agents say

function demoTaskState(taskId) {
  return app.mode === "demo" ? app.demo?.tasks.get(taskId) ?? null : null;
}

function shortTitle(taskId) {
  const title = graph.milestone?.tasks.find((task) => task.id === taskId)?.title ?? taskId;
  return title.length > 26 ? `${title.slice(0, 25).trimEnd()}…` : title;
}

function summonLine(worker) {
  const milestoneId = graph.milestone?.id ?? "the milestone";
  if (worker.role === "qa") return `QA, walk ${milestoneId}`;
  if (worker.walker === "check") return `Verifier, check ${milestoneId}`;
  if (worker.role === "verifier") return `Verifier, check ${worker.taskId}`;
  if (worker.role === "reworker") return `Reworker, fix ${worker.taskId}`;
  return `${worker.taskId}, you're up`;
}

// Live lines use only what the plan and the repo say; the demo may name criteria (it is labelled simulated).
function workLine(worker) {
  const demoTask = demoTaskState(worker.taskId);
  if (worker.role === "implementer") return `Building: ${shortTitle(worker.taskId)}`;
  if (worker.walker === "check") return `Checking ${worker.taskId}`;
  if (worker.role === "verifier") return demoTask ? `Checking AC1–AC${demoTask.acCount}` : `Checking ${worker.taskId}`;
  if (worker.role === "reworker") {
    if (demoTask?.failedAc) return `Fixing AC${demoTask.failedAc}`;
    return demoTask ? "Fixing the QA finding" : `Fixing ${worker.taskId}`;
  }
  if (worker.role === "qa" && worker.tourIndex === 0 && app.mode !== "demo") return `Walking ${graph.milestone?.id ?? "the milestone"}`;
  return null;
}

function verdictLine(worker, passed) {
  if (worker.walker === "check") return "Milestone checks out ✓";
  if (worker.role === "qa") {
    if (app.mode === "demo") return "All good ✓";
    const count = app.view?.qa?.count;
    return count ? `Done: ${count} to fix in the run` : "All good ✓";
  }
  if (worker.role !== "verifier") return null;
  if (passed) return "Pass ✓";
  const failedAc = demoTaskState(worker.taskId)?.failedAc;
  return failedAc ? `AC${failedAc} fails ✕` : `${worker.taskId} fails ✕`;
}

function leavingLine(worker) {
  const status = app.view?.statuses.get(worker.taskId);
  if (worker.role === "implementer") {
    if (status === "BLOCKED") return "Blocked: needs you";
    return status && status !== "TODO" && status !== "BUILDING" ? "Checks pass ✓" : null;
  }
  if (worker.role === "reworker") return "Fixed, recheck please";
  return null;
}

// One line over a figure: the newest replaces that figure's older line, and the oldest goes when there are too many.
function say(speaker, text) {
  if (!app.showTalk || !text || !graph.layout) return;
  const isOrchestrator = speaker === "orchestrator";
  const figure = isOrchestrator ? graph.orchestrator?.figure : speaker.figure;
  if (!figure) return;
  const role = isOrchestrator ? "orchestrator" : speaker.role;
  for (const entry of graph.talk.filter((other) => other.figure === figure)) dropTalk(entry);
  const line = text.length > TALK.length ? `${text.slice(0, TALK.length - 1)}…` : text;
  const bubble = createElement("div", { className: `talk-bubble talk-${role}`, text: line });
  const anchor = createElement("div", { className: "talk-anchor" }, [bubble]);
  const object = new CSS2DObject(anchor);
  object.center.set(0.5, 1);
  object.position.set(0, ROLES[role].height + 0.3, 0);
  figure.add(object);
  graph.talk.push({ figure, object, anchor, bubble, born: app.time });
  while (graph.talk.length > TALK.max) dropTalk(graph.talk[0]);
}

function dropTalk(entry) {
  entry.figure.remove(entry.object);
  entry.anchor.remove();
  graph.talk = graph.talk.filter((other) => other !== entry);
}

// Fades lines in and out, and stacks a line above a newer one it would cover (or hides it when there's no room).
function updateTalk() {
  const placed = [];
  for (const entry of [...graph.talk].reverse()) {
    const age = app.time - entry.born;
    if (age > TALK.seconds || !app.showTalk) {
      dropTalk(entry);
      continue;
    }
    const visibleFigure = entry.figure.visible && entry.figure.parent;
    const opacity = reducedMotion ? 1 : Math.min(1, age / 0.15) * Math.min(1, (TALK.seconds - age) / 0.5);
    const rect = entry.anchor.getBoundingClientRect();
    if (!visibleFigure || rect.width === 0) {
      entry.bubble.style.visibility = "hidden";
      continue;
    }
    const height = rect.height + 4;
    let lift = 0;
    const shifted = () => ({ left: rect.left, right: rect.right, top: rect.top - lift, bottom: rect.bottom - lift });
    while (placed.some((other) => rectsOverlap(shifted(), other)) && lift < height * 3) lift += height;
    if (placed.some((other) => rectsOverlap(shifted(), other))) {
      entry.bubble.style.visibility = "hidden";
      continue;
    }
    entry.bubble.style.visibility = "";
    entry.bubble.style.opacity = String(opacity);
    entry.bubble.style.transform = lift ? `translateY(${-lift}px)` : "";
    placed.push(shifted());
  }
}

function moveAlongPath(worker, speed, deltaSeconds) {
  worker.travelled += speed * deltaSeconds;
  const { position, yaw } = pointOnPath(worker.path, worker.travelled);
  worker.figure.position.copy(position);
  turnTowards(worker.figure, yaw, deltaSeconds);
  return worker.travelled >= pathLength(worker.path);
}

function updateWorker(worker, deltaSeconds) {
  const { figure, animator } = worker;
  worker.stateTime += deltaSeconds;
  const time = worker.stateTime;

  // With reduced motion nobody travels: a worker on its way is placed at its task.
  if (reducedMotion && TRAVEL_STATES.has(worker.state)) {
    worker.slot = null;
    if (worker.afterWalk === "waiting") {
      figure.position.copy(spotFor(worker.taskId, WAIT_SPOT));
      enterState(worker, "waiting");
    } else placeAtWork(worker);
  }
  if (reducedMotion && GONE_STATES.has(worker.state)) {
    removeWorker(worker);
    return;
  }

  switch (worker.state) {
    case "queued": {
      const firstInQueue = [...graph.workers.values()].find((other) => other.state === "queued");
      if (firstInQueue === worker && claimSlot(worker)) enterState(worker, "summoned");
      break;
    }
    case "summoned": {
      const angle = SUMMON_SLOT_ANGLES[worker.slot];
      figure.position.copy(platformCenter().add(platformOffset(angle, PLATFORM.slotRadius)));
      figure.rotation.y = angle;
      const appear = THREE.MathUtils.smoothstep(time, LIFE.appearFrom, LIFE.appearTo);
      animator.setOpacity(appear);
      animator.setGlow(reducedMotion ? 0 : 1 - THREE.MathUtils.smoothstep(time, LIFE.appearTo - 0.2, LIFE.summon), GOLD);
      figure.scale.setScalar(0.55 + 0.45 * appear);
      figure.position.y += (1 - appear) * 0.5;
      if (time >= LIFE.summon) {
        figure.scale.setScalar(1);
        animator.setGlow(0, GOLD);
        enterState(worker, "steppingOut");
      }
      break;
    }
    case "steppingOut": {
      const angle = SUMMON_SLOT_ANGLES[worker.slot];
      const share = Math.min(1, time / LIFE.stepOut);
      const radius = THREE.MathUtils.lerp(PLATFORM.slotRadius, PLATFORM.edgeRadius, share);
      figure.position.copy(platformCenter().add(platformOffset(angle, radius)));
      figure.rotation.y = angle;
      if (share >= 1) enterState(worker, "crouching");
      break;
    }
    case "crouching": {
      const angle = SUMMON_SLOT_ANGLES[worker.slot];
      figure.position.copy(platformCenter().add(platformOffset(angle, PLATFORM.edgeRadius)));
      figure.rotation.y = angle;
      if (time >= LIFE.crouch) enterState(worker, "jumping");
      break;
    }
    case "jumping": {
      const share = Math.min(1, time / LIFE.jump);
      const airTime = share * LIFE.jump;
      figure.position.lerpVectors(worker.from, worker.to, share);
      figure.position.y = Math.max(0, worker.from.y + worker.leap.speed * airTime - 0.5 * worker.leap.gravity * airTime * airTime);
      if (share >= 1) {
        figure.position.y = 0;
        enterState(worker, "landing");
      }
      break;
    }
    case "landing":
      // It takes its tools while it gets up.
      animator.setToolShown(Math.min(1, time / LIFE.land));
      turnTowards(figure, yawTowards(figure.position, worker.spot), deltaSeconds, 6);
      if (time >= LIFE.land) {
        animator.setToolShown(1);
        if (!reducedMotion) {
          effects.emit({ position: animator.emitterPosition(new THREE.Vector3()), count: 8, color: ROLES[worker.role].accent, speed: 0.8, spread: 1, life: [0.25, 0.5], size: [0.04, 0.07], alpha: 0.9 });
        }
        enterState(worker, "running");
      }
      break;
    case "running":
      if (moveAlongPath(worker, LIFE.runSpeed, deltaSeconds)) enterState(worker, "working");
      break;
    case "walking":
      if (moveAlongPath(worker, LIFE.walkSpeed, deltaSeconds)) {
        const next = worker.afterWalk;
        worker.afterWalk = null;
        if (next === "waiting") {
          worker.yaw = yawTowards(figure.position, spotFor(worker.taskId, FACE_POINT));
          enterState(worker, "waiting");
        } else enterState(worker, "working");
      }
      break;
    case "working":
      figure.position.copy(worker.spot);
      turnTowards(figure, worker.yaw - animator.yawOffset(), deltaSeconds, 8);
      if (worker.walker === "check") {
        updateScan(worker);
        if (worker.stateTime >= CHECK_LOOK.seconds) checkNext(worker);
        break;
      }
      if (worker.role === "qa") {
        updateScan(worker);
        updateQaLook(worker);
        break;
      } else if (worker.role === "verifier") updateScan(worker);
      else if (!reducedMotion && animator.consumeHit()) {
        if (worker.role === "implementer") hammerHit(worker);
        else reworkTap(worker);
      }
      if (app.mode === "live") {
        const node = graph.nodes.get(worker.taskId);
        if (node) node.liveWork += deltaSeconds;
      }
      break;
    case "alert":
      // First the start at what it found, then a "no" that sends the task back to rework.
      turnTowards(figure, worker.yaw, deltaSeconds, 6);
      if (time >= QA_LOOK.alertSeconds && !worker.rejecting) {
        worker.rejecting = true;
        animator.play("refuse", { duration: QA_LOOK.rejectSeconds });
        demoQaFinding(worker.taskId);
      }
      if (time >= QA_LOOK.alertSeconds + QA_LOOK.rejectSeconds) {
        worker.rejecting = false;
        qaNext(worker);
      }
      break;
    case "verdict":
      if (time >= LIFE.verdict && (worker.role === "qa" || worker.walker)) {
        enterState(worker, "leaving");
        break;
      }
      if (time >= LIFE.verdict) {
        const wantedRole = app.view?.workers.find((candidate) => candidate.taskId === worker.taskId)?.role;
        if (wantedRole === "verifier") enterState(worker, "working");
        else if (worker.linger && wantedRole === "reworker") enterState(worker, "walking", { to: spotFor(worker.taskId, WAIT_SPOT), then: "waiting" });
        else enterState(worker, "leaving");
      }
      break;
    case "waiting":
      turnTowards(figure, worker.yaw, deltaSeconds, 6);
      if (worker.role === "qa" && worker.awaitingFix && qaFinished()) {
        worker.awaitingFix = false;
        enterState(worker, "verdict", { passed: true });
      }
      break;
    case "leaving":
      if (moveAlongPath(worker, LIFE.walkSpeed, deltaSeconds)) enterState(worker, "dissolving");
      break;
    case "dissolving": {
      const share = Math.min(1, time / LIFE.dissolve);
      animator.setOpacity(1 - share);
      animator.setGlow(share, new THREE.Color(ROLES[worker.role].accent));
      figure.position.y = share * 0.35;
      figure.scale.setScalar(1 - share * 0.25);
      if (share >= 1) {
        removeWorker(worker);
        return;
      }
      break;
    }
    default:
      break;
  }
  animator.update(deltaSeconds, reducedMotion);
}

function syncLandingMarkers(view) {
  if (!graph.layout) return;
  for (const [taskId, marker] of graph.landingMarkers) {
    if (view.landing.has(taskId)) continue;
    graph.workerRoot.remove(marker);
    disposeObject(marker);
    graph.landingMarkers.delete(taskId);
  }
  for (const taskId of view.landing) {
    if (graph.landingMarkers.has(taskId)) continue;
    say("orchestrator", `Landing ${taskId}`);
    const marker = new THREE.Mesh(sharedGeometry.marker, new THREE.MeshStandardMaterial({ color: COLORS.landing, emissive: COLORS.landing, emissiveIntensity: 0.4 }));
    marker.rotation.x = Math.PI;
    // Floats where a worker would stand, so the task's label never hides it.
    const spot = spotFor(taskId, WORK_SPOT);
    marker.position.set(spot.x, 0.75, spot.z);
    marker.userData.baseY = marker.position.y;
    graph.workerRoot.add(marker);
    graph.landingMarkers.set(taskId, marker);
  }
}

// ---------------------------------------------------------------- highlights

function relatedTaskIds(taskId) {
  const related = new Set([taskId]);
  for (const edge of graph.milestone?.edges ?? []) {
    if (edge.from === taskId) related.add(edge.to);
    if (edge.to === taskId) related.add(edge.from);
  }
  return related;
}

function updateHighlights() {
  const focusId = app.selectedTaskId ?? app.hoveredTaskId;
  const related = focusId ? relatedTaskIds(focusId) : null;

  for (const record of graph.edges) {
    const incoming = focusId !== null && record.edge.to === focusId;
    const outgoing = focusId !== null && record.edge.from === focusId;
    const isRelated = incoming || outgoing;
    const color = incoming ? COLORS.edgeIn : outgoing ? COLORS.edgeOut : COLORS.edge;
    record.line.visible = !record.edge.redundant || isRelated;
    record.arrow.visible = record.line.visible;
    record.material.color.set(color);
    record.arrowMaterial.color.set(color);
    record.material.opacity = isRelated ? 1 : focusId ? 0.16 : 0.8;
    record.arrowMaterial.opacity = isRelated ? 1 : focusId ? 0.16 : 0.85;
    if (record.labelElement) {
      record.labelElement.classList.toggle("is-visible", isRelated && record.line.visible);
      record.labelElement.classList.toggle("is-outgoing", outgoing);
    }
  }

  const inFlightIds = new Set(app.view?.inFlightRows.map((row) => row.taskId) ?? []);
  for (const [taskId, node] of graph.nodes) {
    node.label.classList.toggle("is-selected", taskId === app.selectedTaskId);
    node.label.classList.toggle("is-dim", Boolean(related) && !related.has(taskId));
    node.label.classList.toggle("is-emph", taskId === focusId || inFlightIds.has(taskId) || (related?.has(taskId) ?? false));
  }

  const selectedNode = graph.nodes.get(app.selectedTaskId);
  selectionRing.visible = Boolean(selectedNode);
  if (selectedNode) selectionRing.position.set(selectedNode.mesh.position.x, 0.02, selectedNode.mesh.position.z);
  const hoveredNode = app.hoveredTaskId !== app.selectedTaskId ? graph.nodes.get(app.hoveredTaskId) : null;
  hoverRing.visible = Boolean(hoveredNode);
  if (hoveredNode) hoverRing.position.set(hoveredNode.mesh.position.x, 0.02, hoveredNode.mesh.position.z);
}

function selectTask(taskId, { focusCamera = false } = {}) {
  app.selectedTaskId = taskId && graph.nodes.has(taskId) ? taskId : null;
  updateHighlights();
  renderPanel();
  if (focusCamera && app.selectedTaskId) focusOnTask(app.selectedTaskId);
}

// ---------------------------------------------------------------- camera

function boxCorners(box) {
  const corners = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));
  return corners;
}

// Finds the closest camera distance along FIT_DIRECTION that keeps every corner on screen.
function fitDistance(box, target) {
  const corners = boxCorners(box);
  const probe = camera.clone();
  let low = 1;
  let high = 2500;
  for (let iteration = 0; iteration < 32; iteration += 1) {
    const middle = (low + high) / 2;
    probe.position.copy(target).addScaledVector(FIT_DIRECTION, middle);
    probe.lookAt(target);
    probe.updateMatrixWorld();
    const fits = corners.every((corner) => {
      const projected = corner.clone().project(probe);
      return projected.z < 1 && Math.abs(projected.x) <= 0.9 && Math.abs(projected.y) <= 0.84;
    });
    if (fits) high = middle;
    else low = middle;
  }
  return high;
}

function moveCamera(target, distance, instant) {
  const position = target.clone().addScaledVector(FIT_DIRECTION, distance);
  if (instant || reducedMotion) {
    cameraTween = null;
    controls.target.copy(target);
    camera.position.copy(position);
    controls.update();
    return;
  }
  cameraTween = { start: clockNow(), duration: 0.7, fromPosition: camera.position.clone(), toPosition: position, fromTarget: controls.target.clone(), toTarget: target.clone() };
}

// The box to frame: the waves in range, the lanes that have tasks there, and the orchestrator's platform.
// `depthLimit` frames only the lanes down to that depth (the work in flight), for the first view.
function sceneBox(waveRange = null, depthLimit = null) {
  const { bounds, platform, positions } = graph.layout;
  const minX = waveRange ? (waveRange[0] - 1) * LAYOUT.column : bounds.minX;
  const maxX = waveRange ? (waveRange[1] - 1) * LAYOUT.column : bounds.maxX;
  let maxZ = bounds.maxZ;
  if (depthLimit !== null) maxZ = depthLimit;
  else if (waveRange) {
    const zInRange = graph.milestone.tasks.filter((task) => task.wave >= waveRange[0] && task.wave <= waveRange[1]).map((task) => positions.get(task.id).z);
    maxZ = Math.max(...zInRange) + LAYOUT.stack;
  }
  const leftMargin = !waveRange || waveRange[0] === 1 ? (renderer.domElement.clientWidth < 640 ? 3 : 7.5) : 1;
  return new THREE.Box3(new THREE.Vector3(minX - leftMargin, 0, platform.z - 1.6), new THREE.Vector3(maxX + 1.2, platform.y + 3.2, maxZ + 1.2));
}

function columnPixelsAt(distance) {
  const probe = camera.clone();
  const target = new THREE.Vector3(0, 0, 0);
  probe.position.copy(target).addScaledVector(FIT_DIRECTION, distance);
  probe.lookAt(target);
  probe.updateMatrixWorld();
  const left = new THREE.Vector3(0, 0, 0).project(probe);
  const right = new THREE.Vector3(LAYOUT.column, 0, 0).project(probe);
  return Math.abs(right.x - left.x) * (renderer.domElement.clientWidth / 2);
}

// "all" frames the whole milestone. "start" does too when titles stay readable; otherwise it frames
// a window of waves from the first unfinished one, and says so.
function fitView(kind = "all", { instant = false } = {}) {
  if (!graph.layout) return;
  let box = sceneBox();
  let target = box.getCenter(new THREE.Vector3());
  let distance = fitDistance(box, target);
  ui.viewHint.hidden = true;

  if (kind === "start" && columnPixelsAt(distance) < START_COLUMN_PX) {
    const canvasWidth = renderer.domElement.clientWidth || 800;
    const waveCount = graph.layout.waveCount;
    // Start at the work in flight, else at the first unfinished wave.
    const inFlightIds = new Set(app.view?.inFlightRows.map((row) => row.taskId) ?? []);
    const unfinished = graph.milestone.tasks.filter((task) => !["DONE", "QA"].includes(app.view?.statuses.get(task.id) ?? task.status));
    const startCandidates = graph.milestone.tasks.filter((task) => inFlightIds.has(task.id));
    const anchorTasks = startCandidates.length ? startCandidates : unfinished;
    const firstWave = anchorTasks.length ? Math.min(...anchorTasks.map((task) => task.wave)) : 1;
    // Frame the lanes only down to the work (in flight, or the first wave to do), then the widest
    // window of waves that still reaches the target size (at least three waves). Narrowing stops once
    // it no longer helps: then the depth, not the width, sets the zoom.
    const depthAnchors = startCandidates.length ? startCandidates : unfinished.filter((task) => task.wave === firstWave);
    const depthLimit = depthAnchors.length ? Math.max(...depthAnchors.map((task) => graph.layout.positions.get(task.id).z)) + LAYOUT.stack * 0.6 : null;
    const cropped = depthLimit !== null && depthLimit < graph.layout.bounds.maxZ - 0.5;
    let waveRange = [1, waveCount];
    let previousPixels = 0;
    let lastWindow = "";
    for (let visibleWaves = Math.max(3, waveCount); visibleWaves >= 3; visibleWaves -= 1) {
      const startWave = Math.max(1, Math.min(firstWave, waveCount - visibleWaves + 1));
      const endWave = Math.min(waveCount, startWave + visibleWaves - 1);
      if (`${startWave}-${endWave}` === lastWindow) continue;
      lastWindow = `${startWave}-${endWave}`;
      const candidateBox = sceneBox([startWave, endWave], cropped ? depthLimit : null);
      const candidateTarget = candidateBox.getCenter(new THREE.Vector3());
      const candidateDistance = fitDistance(candidateBox, candidateTarget);
      const pixels = columnPixelsAt(candidateDistance);
      if (previousPixels && pixels < previousPixels * 1.03) break;
      [box, target, distance, previousPixels, waveRange] = [candidateBox, candidateTarget, candidateDistance, pixels, [startWave, endWave]];
      if (pixels >= START_COLUMN_PX || endWave - startWave + 1 <= Math.floor(canvasWidth / START_COLUMN_PX)) {
        if (pixels >= START_COLUMN_PX * 0.9) break;
      }
    }
    const windowed = waveRange[0] !== 1 || waveRange[1] !== waveCount;
    if (windowed || cropped) {
      const waves = windowed ? `From wave ${waveRange[0]} of ${waveCount}` : `All ${waveCount} waves`;
      ui.viewHint.textContent = `${waves}${cropped ? ", around the work" : ""}. Fit shows the whole milestone.`;
      ui.viewHint.hidden = false;
    }
  }
  moveCamera(target, distance, instant);
}

function focusOnTask(taskId) {
  setFollow(false);
  const position = graph.layout.positions.get(taskId);
  const distance = Math.min(camera.position.distanceTo(controls.target), 26);
  moveCamera(new THREE.Vector3(position.x, 0, position.z), distance, false);
}

// ---------------------------------------------------------------- level of detail for labels

function updateLabelDetail() {
  if (!graph.layout) return;
  const target = controls.target;
  const left = new THREE.Vector3(target.x, 0, target.z).project(camera);
  const right = new THREE.Vector3(target.x + LAYOUT.column, 0, target.z).project(camera);
  const columnPixels = Math.abs(right.x - left.x) * (renderer.domElement.clientWidth / 2);
  let level = "lod-sparse";
  if (columnPixels >= LOD_FULL_COLUMN_PX) level = "lod-full";
  else if (columnPixels >= LOD_ID_COLUMN_PX) level = "lod-id";
  else if (columnPixels >= LOD_TINY_COLUMN_PX) level = "lod-tiny";
  const narrowWaves = columnPixels < 62;
  const labelMax = Math.round(THREE.MathUtils.clamp(columnPixels * 0.94, 24, 190));
  const layer = labelRenderer.domElement;
  if (level !== lodState.level) {
    layer.classList.remove("lod-full", "lod-id", "lod-tiny", "lod-sparse");
    layer.classList.add(level);
  }
  if (narrowWaves !== lodState.narrowWaves) layer.classList.toggle("waves-narrow", narrowWaves);
  if (labelMax !== lodState.labelMax) layer.style.setProperty("--label-max", `${labelMax}px`);
  const narrowStage = renderer.domElement.clientWidth < 640;
  if (narrowStage !== lodState.narrowStage) layer.classList.toggle("stage-narrow", narrowStage);
  lodState = { level, narrowWaves, labelMax, narrowStage };
}

// ---------------------------------------------------------------- animation

function easeInOut(progress) {
  return progress < 0.5 ? 2 * progress * progress : 1 - (-2 * progress + 2) ** 2 / 2;
}

function workingWorkerAt(taskId, role) {
  for (const worker of graph.workers.values()) if (worker.taskId === taskId && worker.role === role && worker.state === "working") return worker;
  return null;
}

// Per frame: rock left on the task, the seam, the scan band or polish glint, the progress ring,
// the verdict stamps, and the pulse or shake of the whole node.
function animateNodes(now, deltaSeconds) {
  const cameraQuaternion = camera.quaternion;
  for (const node of graph.nodes.values()) {
    const { shape, status } = node;
    if (!status) continue;
    const active = ACTIVE_STATUSES.has(status);
    const progress = active ? stepProgress(node) : 0;

    // Rock: the builder's hits take it off; anything else (and reduced motion) sets it directly.
    const builder = status === "BUILDING" ? workingWorkerAt(node.task.id, "implementer") : null;
    const target = fragmentTarget(node);
    if ((!builder || reducedMotion) && shape.visibleFragments !== target) setVisibleFragments(shape, target);
    shape.piece.visible = status !== "TODO" && !(status === "BLOCKED" && shape.visibleFragments === shape.fragments.length);

    // The flaw: shows with the failed check, fades as the reworker repairs it.
    let seamTarget = 0;
    if (status === "REWORK") seamTarget = app.mode === "demo" ? 1 - progress * 0.9 : 1 - (progress / LIVE_REVEAL.limit) * 0.65;
    if (reducedMotion) node.seam = seamTarget;
    else node.seam += (seamTarget - node.seam) * Math.min(1, deltaSeconds * 5);
    shape.uniforms.uSeam.value = node.seam;

    // A glowing band: the verifier's scan plane, or one polish glint when the task passes.
    const uniforms = shape.uniforms;
    if (node.glintStart !== null && !reducedMotion && now - node.glintStart < 0.9) {
      const share = (now - node.glintStart) / 0.9;
      uniforms.uBand.value = Math.sin(share * Math.PI);
      uniforms.uBandY.value = share * (shape.height + 0.1);
      uniforms.uBandColor.value.set("#FFFFFF");
    } else if (node.scan && status === "REVIEW") {
      uniforms.uBand.value = 1;
      uniforms.uBandY.value = node.scan.y;
      uniforms.uBandColor.value.set("#CCFBF1");
    } else uniforms.uBand.value = 0;

    // Progress ring on the floor while work is going on.
    const ringVisible = active && (progress > 0.001 || Boolean(builder) || Boolean(workingWorkerAt(node.task.id, status === "REVIEW" ? "verifier" : "reworker")));
    node.ring.visible = ringVisible;
    if (ringVisible) {
      node.ring.material.uniforms.uProgress.value = progress;
      node.ring.material.uniforms.uColor.value.set(STATUS[status].color);
    }

    // Glow: active pieces breathe a little; polished ones stay calm.
    let intensity = active ? 0.2 : status === "QA" || status === "DONE" ? 0.06 : 0.04;
    if (active && !reducedMotion) intensity += Math.sin(now * 2.2) * 0.06;
    if (node.task.id === app.selectedTaskId) intensity += 0.12;
    let scale = 1;
    if (node.pulseStart !== null) {
      const share = (now - node.pulseStart) / 0.7;
      if (share >= 1 || reducedMotion) node.pulseStart = null;
      else {
        scale = 1 + Math.sin(share * Math.PI) * 0.1;
        intensity += Math.sin(share * Math.PI) * 0.4;
      }
    }
    shape.pieceMaterial.emissiveIntensity = intensity;
    node.group.scale.setScalar(scale);
    const shaking = node.shakeStart !== null && now - node.shakeStart < 0.12 && !reducedMotion;
    shape.group.position.set(shaking ? (effectRandom() - 0.5) * 0.05 : 0, 0, shaking ? (effectRandom() - 0.5) * 0.05 : 0);

    animateStamps(node, now, cameraQuaternion);
  }
}

// The verdict: a check that drops onto a passed task and stays, or a cross that shows for a moment.
function animateStamps(node, now, cameraQuaternion) {
  const base = nodeCenter(node);
  const top = node.shape.height + 0.52;
  const passed = node.status === "QA" || node.status === "DONE";
  if (passed && node.checkStart !== null) {
    const share = reducedMotion ? 1 : Math.min(1, (now - node.checkStart) / 0.45);
    const drop = (1 - share) ** 2;
    node.check.position.set(base.x + 0.5, top + drop * 0.9, base.z + 0.42);
    node.check.scale.setScalar(0.62 * (1 + Math.sin(share * Math.PI) * 0.25));
    node.check.quaternion.copy(cameraQuaternion);
    setStampOpacity(node.check, Math.min(1, share * 3));
  } else node.check.visible = false;

  const crossAge = node.crossStart === null ? Infinity : now - node.crossStart;
  if (crossAge < 2.6) {
    const share = Math.min(1, crossAge / 0.35);
    node.cross.position.set(base.x + 0.5, top + (1 - share) ** 2 * 0.9, base.z + 0.42);
    node.cross.scale.setScalar(0.62 * (1 + Math.sin(share * Math.PI) * 0.25));
    node.cross.quaternion.copy(cameraQuaternion);
    setStampOpacity(node.cross, Math.min(1, share * 3) * Math.min(1, (2.6 - crossAge) / 0.6));
  } else node.cross.visible = false;
}

function animateWorkers(deltaSeconds, now) {
  const platformTop = graph.orchestrator ? graph.orchestrator.group.position.clone().add(new THREE.Vector3(0, 2.4, 0)) : null;
  for (const worker of [...graph.workers.values()]) {
    updateWorker(worker, deltaSeconds);
    if (!graph.workers.has(worker.id)) continue;
    const { figure, beam } = worker;

    // The beam from the orchestrator to the worker, with dashes that travel towards the worker.
    const showBeam = platformTop && figure.visible && !GONE_STATES.has(worker.state) && worker.state !== "queued";
    beam.visible = Boolean(showBeam);
    if (showBeam) {
      const head = figure.position.clone().add(new THREE.Vector3(0, ROLES[worker.role].height * 0.85, 0));
      const positions = beam.geometry.attributes.position;
      positions.setXYZ(0, platformTop.x, platformTop.y, platformTop.z);
      positions.setXYZ(1, head.x, head.y, head.z);
      positions.needsUpdate = true;
      const offset = reducedMotion ? 0 : -now * 1.4;
      const distances = beam.geometry.attributes.lineDistance;
      distances.setX(0, offset);
      distances.setX(1, offset + platformTop.distanceTo(head));
      distances.needsUpdate = true;
    }
  }

  for (const marker of [...graph.landingMarkers.values(), ...graph.qaMarkers.values()]) {
    marker.position.y = marker.userData.baseY + (reducedMotion ? 0 : Math.sin(now * 2.4) * 0.08);
    if (!reducedMotion) marker.rotation.y = now * 0.8;
  }
}

function orchestratorSummon() {
  const orchestrator = graph.orchestrator;
  if (!orchestrator || reducedMotion) return;
  orchestrator.pulseStart = clockNow();
  const { animator } = orchestrator;
  // One cast covers summons that start close together.
  if (animator.action === "summon" && animator.actionTime < LIFE.summon * 0.5) return;
  animator.action = null;
  animator.play("summon", { duration: LIFE.summon * 1.1 });
}

// Where the orchestrator belongs: above the part of the graph being worked on; when idle, above the part in view.
function orchestratorHomeX() {
  const activeWorkers = [...graph.workers.values()].filter((worker) => !GONE_STATES.has(worker.state));
  const { minX, maxX } = graph.layout.bounds;
  if (!activeWorkers.length) return THREE.MathUtils.clamp(controls.target.x, minX, maxX);
  return activeWorkers.reduce((sum, worker) => sum + worker.spot.x, 0) / activeWorkers.length;
}

function animateOrchestrator(deltaSeconds, now, lifeDelta) {
  const orchestrator = graph.orchestrator;
  if (!orchestrator) return;
  const desiredX = orchestratorHomeX();
  if (reducedMotion) orchestrator.group.position.x = desiredX;
  else orchestrator.group.position.x += (desiredX - orchestrator.group.position.x) * Math.min(1, deltaSeconds * 0.9);

  const { animator } = orchestrator;
  if (animator.action === "summon" && animator.actionTime >= LIFE.summon * 1.1) animator.play("idle");
  animator.update(lifeDelta, reducedMotion);
  const halo = orchestrator.figure.userData.animator.parts.halo;
  if (halo && !reducedMotion) halo.rotation.z = now * 0.5;

  // The summon pulse: rim, glow and light swell for a moment.
  let pulse = 0;
  if (orchestrator.pulseStart !== null) {
    const share = (now - orchestrator.pulseStart) / 1.2;
    if (share >= 1) orchestrator.pulseStart = null;
    else pulse = Math.sin(share * Math.PI);
  }
  const breathe = reducedMotion ? 0 : Math.sin(now * 0.9) * 0.03;
  orchestrator.rimMaterial.emissiveIntensity = 0.25 + pulse * 1.1;
  orchestrator.glowMaterial.opacity = 0.16 + breathe + pulse * 0.3;
  orchestrator.light.intensity = 5 + pulse * 14;

  // Slow motes around the platform.
  if (!reducedMotion) {
    orchestrator.moteBudget += deltaSeconds * 5;
    const count = Math.floor(orchestrator.moteBudget);
    orchestrator.moteBudget -= count;
    if (count) {
      const center = platformCenter();
      const angle = effectRandom() * Math.PI * 2;
      const radius = 0.9 + effectRandom() * 0.9;
      effects.emit({ position: center.add(new THREE.Vector3(Math.cos(angle) * radius, 0.1, Math.sin(angle) * radius)), count, color: COLORS.gold, direction: new THREE.Vector3(0, 1, 0), spread: 0.2, speed: 0.3, life: [2.6, 4], size: [0.035, 0.06], alpha: 0.55, swirl: 0.4 });
    }
  }
}

function animateCamera(now) {
  if (!cameraTween) return;
  const progress = Math.min(1, (now - cameraTween.start) / cameraTween.duration);
  const eased = easeInOut(progress);
  camera.position.lerpVectors(cameraTween.fromPosition, cameraTween.toPosition, eased);
  controls.target.lerpVectors(cameraTween.fromTarget, cameraTween.toTarget, eased);
  if (progress >= 1) cameraTween = null;
}

// ---------------------------------------------------------------- follow camera

// The rule: keep the current worker while its moment lasts (its summon, jump and run; a builder's
// first blows; a verifier's whole scan and verdict; a reworker's repair). Then pick the worker with
// the newest event (a summon, an arrival, a verdict), passing over workers shown recently. Glide to
// it with a damped spring capped in speed. With nothing to follow, show the whole milestone.
const director = { subjectId: null, shotStart: 0, shown: new Map(), target: null, distance: null, direction: null, velocity: [0, 0, 0, 0], idleShot: null };

// Following starts from wherever the camera is, so turning it on is a glide, not a cut.
function startFollowFromCamera() {
  director.target = controls.target.clone();
  director.distance = camera.position.distanceTo(controls.target);
  director.direction = camera.position.clone().sub(controls.target).normalize();
  director.velocity = [0, 0, 0, 0];
}
const STATE_WEIGHT = { verdict: 12, alert: 12, summoned: 10, steppingOut: 9, crouching: 9, jumping: 9, landing: 8, running: 7, walking: 3, waiting: 1 };
const WORK_WEIGHT = { verifier: 9, qa: 9, reworker: 8, implementer: 6 };

// The platform, where every worker's story starts.
function platformShot(towards = null) {
  const center = platformCenter();
  return { target: (towards ? center.lerp(towards, 0.5) : center).add(new THREE.Vector3(0, 1.1, 0)), distance: FOLLOW.platformDistance, direction: FOLLOW.direction };
}

// A move by hand (orbit, pan, zoom). In Demo it only interrupts following, which comes back after
// FOLLOW.resumeAfter seconds without one; Fit, picking a task and the Follow button are choices and stay.
const handMove = { active: false, lastAt: 0, resumes: false };

function interruptFollow() {
  if (app.follow) {
    setFollow(false);
    if (app.mode === "demo") {
      handMove.resumes = true;
      ui.viewHint.textContent = LOOKING_HINT;
      ui.viewHint.hidden = false;
    }
  }
  handMove.active = true;
  handMove.lastAt = performance.now();
}

function resumeFollowWhenIdle() {
  if (!handMove.resumes || handMove.active || app.mode !== "demo") return;
  if (performance.now() - handMove.lastAt >= FOLLOW.resumeAfter * 1000) setFollow(true);
}

// `cut` opens on the platform at once, for the start of a run; without it, following glides in from
// wherever the person left the camera.
function setFollow(on, { cut = false } = {}) {
  handMove.resumes = false;
  app.follow = Boolean(on);
  ui.followButton.setAttribute("aria-pressed", String(app.follow));
  director.subjectId = null;
  director.target = null;
  if (app.follow) {
    cameraTween = null;
    if (cut && graph.layout) {
      const opening = platformShot();
      controls.target.copy(opening.target);
      camera.position.copy(opening.target).addScaledVector(opening.direction, opening.distance);
    }
    startFollowFromCamera();
    ui.viewHint.textContent = FOLLOW_HINT;
    ui.viewHint.hidden = false;
  } else if (ui.viewHint.textContent === FOLLOW_HINT || ui.viewHint.textContent === LOOKING_HINT) ui.viewHint.hidden = true;
}

function keepFollowing(subject) {
  if (!subject || !graph.workers.has(subject.id) || GONE_STATES.has(subject.state)) return false;
  const inShot = app.lifeTime - director.shotStart;
  switch (subject.state) {
    case "queued":
    case "summoned":
    case "steppingOut":
    case "crouching":
    case "jumping":
    case "landing":
    case "running":
    case "verdict":
    case "alert":
      return true;
    case "walking":
      return subject.afterWalk === "working";
    case "working": {
      const watched = Math.min(inShot, subject.stateTime);
      if (subject.role === "verifier" || subject.role === "qa") return subject.stateTime < FOLLOW.scanMax;
      return watched < (subject.role === "reworker" ? FOLLOW.reworkHold : FOLLOW.workHold);
    }
    default:
      return false;
  }
}

function pickSubject(current) {
  let best = null;
  let bestScore = -Infinity;
  for (const worker of graph.workers.values()) {
    if (!worker.figure.visible || GONE_STATES.has(worker.state) || worker.state === "queued") continue;
    let score = (worker.state === "working" ? WORK_WEIGHT[worker.role] : (STATE_WEIGHT[worker.state] ?? 0)) - (app.lifeTime - worker.eventAt);
    // A builder whose piece is nearly out has little left to show.
    if (worker.role === "implementer" && worker.state === "working" && (graph.nodes.get(worker.taskId)?.shape.visibleFragments ?? 0) < 3) score -= 4;
    const shownAt = director.shown.get(worker.id);
    if (worker === current || (shownAt !== undefined && app.lifeTime - shownAt < FOLLOW.revisitAfter)) score -= 30;
    if (score > bestScore) [best, bestScore] = [worker, score];
  }
  return best;
}

function shotFor(subject) {
  if (!subject) {
    if (!director.idleShot) {
      const box = sceneBox();
      const target = box.getCenter(new THREE.Vector3());
      director.idleShot = { target, distance: fitDistance(box, target), direction: FIT_DIRECTION };
    }
    return director.idleShot;
  }
  const position = subject.figure.position;
  if (subject.state === "queued") return platformShot();
  if (subject.state === "summoned" || subject.state === "steppingOut") return platformShot(position);
  // The camera leads a leap: it looks between the worker and its landing spot, so the fall stays in frame.
  if (subject.state === "crouching" || subject.state === "jumping") {
    const lead = subject.state === "crouching" ? 0.35 : 0.55;
    return { target: position.clone().lerp(subject.to, lead).add(new THREE.Vector3(0, 0.9, 0)), distance: FOLLOW.travelDistance, direction: FOLLOW.direction };
  }
  if (subject.state === "landing" || subject.state === "running" || (subject.state === "walking" && position.distanceTo(subject.spot) > 1.5)) {
    return { target: position.clone().add(new THREE.Vector3(0, 0.9, 0)), distance: FOLLOW.travelDistance, direction: FOLLOW.direction };
  }
  return { target: position.clone().lerp(taskPosition(subject.taskId), 0.5).add(new THREE.Vector3(0, 0.7, 0)), distance: FOLLOW.workDistance, direction: FOLLOW.direction };
}

// Critically damped spring towards a value, with a speed cap (after Unity's SmoothDamp).
function smoothDamp(current, target, velocity, index, deltaSeconds) {
  const omega = 2 / FOLLOW.smoothTime;
  const x = omega * deltaSeconds;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const maxChange = FOLLOW.maxSpeed * FOLLOW.smoothTime;
  const change = THREE.MathUtils.clamp(current - target, -maxChange, maxChange);
  const temp = (velocity[index] + omega * change) * deltaSeconds;
  velocity[index] = (velocity[index] - omega * temp) * decay;
  let output = current - change + (change + temp) * decay;
  if (target - current > 0 === output > target) {
    output = target;
    velocity[index] = 0;
  }
  return output;
}

function updateFollow(deltaSeconds) {
  if (!app.follow || !graph.layout) return;
  let subject = director.subjectId === null ? null : graph.workers.get(director.subjectId);
  if (!keepFollowing(subject)) {
    const next = pickSubject(subject) ?? (subject && graph.workers.has(subject.id) && !GONE_STATES.has(subject.state) ? subject : null);
    if (subject && next !== subject) director.shown.set(subject.id, app.lifeTime);
    if (next !== subject) director.shotStart = app.lifeTime;
    subject = next;
    director.subjectId = subject?.id ?? null;
  }
  if (subject) director.idleShot = null;
  const shot = shotFor(subject);
  if (!director.target) startFollowFromCamera();
  if (reducedMotion) {
    // No glide with reduced motion: the camera is placed on each new shot and stays there.
    if (director.placedFor === director.subjectId && director.placedFor !== undefined) return;
    director.placedFor = director.subjectId;
    director.target = shot.target.clone();
    director.distance = shot.distance;
    director.direction = shot.direction.clone();
  } else if (deltaSeconds > 0) {
    director.placedFor = undefined;
    director.direction.lerp(shot.direction, 1 - Math.exp(-deltaSeconds / FOLLOW.smoothTime)).normalize();
    director.target.set(
      smoothDamp(director.target.x, shot.target.x, director.velocity, 0, deltaSeconds),
      smoothDamp(director.target.y, shot.target.y, director.velocity, 1, deltaSeconds),
      smoothDamp(director.target.z, shot.target.z, director.velocity, 2, deltaSeconds),
    );
    director.distance = smoothDamp(director.distance, shot.distance, director.velocity, 3, deltaSeconds);
  }
  controls.target.copy(director.target);
  camera.position.copy(director.target).addScaledVector(director.direction, director.distance);
}

// ---------------------------------------------------------------- labels that yield

// A task's label must not cover the piece or the worker of another task that is being worked on:
// it drops its title, and fades if its ID alone would still cover them.
const labelSizes = new WeakMap();
const projected = new THREE.Vector3();

function toScreen(point, width, height) {
  projected.copy(point).project(camera);
  return { x: ((projected.x + 1) / 2) * width, y: ((1 - projected.y) / 2) * height, behind: projected.z > 1 };
}

function screenRect(points, width, height) {
  const rect = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const point of points) {
    const { x, y, behind } = toScreen(point, width, height);
    if (behind) return null;
    rect.left = Math.min(rect.left, x);
    rect.right = Math.max(rect.right, x);
    rect.top = Math.min(rect.top, y);
    rect.bottom = Math.max(rect.bottom, y);
  }
  return rect;
}

function rectsOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function labelSize(node) {
  const cached = labelSizes.get(node.label);
  const fresh = cached && cached.level === lodState.level && cached.labelMax === lodState.labelMax && clockNow() - cached.at < 1;
  // A yielding label shows only its ID, so its full size is the one measured before it yielded.
  if (cached && (node.labelMode !== "full" || fresh)) return cached;
  const idElement = node.label.querySelector(".id");
  const size = { width: node.label.offsetWidth, height: node.label.offsetHeight, idWidth: idElement.offsetWidth + 12, idHeight: idElement.offsetHeight + 5, level: lodState.level, labelMax: lodState.labelMax, at: clockNow() };
  labelSizes.set(node.label, size);
  return size;
}

function updateLabelYield() {
  const width = renderer.domElement.clientWidth;
  const height = renderer.domElement.clientHeight;
  if (!width || !height) return;
  const busy = new Set();
  const guarded = [];
  for (const worker of graph.workers.values()) {
    if (!worker.figure.visible || GONE_STATES.has(worker.state)) continue;
    busy.add(worker.taskId);
    const base = worker.figure.position;
    const reach = 0.45;
    const tall = ROLES[worker.role].height;
    const rect = screenRect([base.clone().add(new THREE.Vector3(-reach, 0, 0)), base.clone().add(new THREE.Vector3(reach, tall, 0)), base.clone().add(new THREE.Vector3(0, 0, reach)), base.clone().add(new THREE.Vector3(0, tall, -reach))], width, height);
    if (rect) guarded.push({ taskId: worker.taskId, rect });
  }
  for (const node of graph.nodes.values()) {
    if (!busy.has(node.task.id) && !ACTIVE_STATUSES.has(node.status)) continue;
    const center = nodeCenter(node);
    const radius = node.shape.radius + 0.12;
    const top = node.shape.height;
    const corners = [];
    for (const [dx, dz] of [[-radius, 0], [radius, 0], [0, -radius], [0, radius]]) {
      corners.push(new THREE.Vector3(center.x + dx, 0, center.z + dz), new THREE.Vector3(center.x + dx, top, center.z + dz));
    }
    const rect = screenRect(corners, width, height);
    if (rect) guarded.push({ taskId: node.task.id, rect });
  }

  for (const node of graph.nodes.values()) {
    let mode = "full";
    if (guarded.length && node.task.id !== app.selectedTaskId) {
      const size = labelSize(node);
      const anchor = toScreen(nodeCenter(node).clone().add(node.labelObject.position), width, height);
      const covers = (labelWidth, labelHeight) => {
        const rect = { left: anchor.x - labelWidth / 2, right: anchor.x + labelWidth / 2, top: anchor.y - labelHeight, bottom: anchor.y };
        return guarded.some((entry) => entry.taskId !== node.task.id && rectsOverlap(rect, entry.rect));
      };
      if (!anchor.behind && covers(size.width, size.height)) mode = covers(size.idWidth, size.idHeight) ? "faint" : "id";
    }
    if (node.labelMode !== mode) {
      node.label.classList.toggle("is-yielding", mode !== "full");
      node.label.classList.toggle("is-faint", mode === "faint");
      node.labelMode = mode;
    }
  }
}

const clock = new THREE.Clock();
function renderFrame() {
  const realDelta = Math.min(clock.getDelta(), 0.1);
  const deltaSeconds = app.paused ? 0 : realDelta;
  app.time += deltaSeconds;
  const now = clockNow();
  // Life cycle and effects run at the demo's speed, so a faster demo is a faster film.
  const lifeDelta = deltaSeconds * (app.mode === "demo" ? app.demoSpeed : 1);
  app.lifeTime += lifeDelta;
  if (app.mode === "demo" && app.demo && graph.milestone) {
    if (stepDemo(app.demo, lifeDelta)) applyView(viewFromDemo(app.demo));
  }
  animateCamera(now);
  if (graph.layout) {
    animateWorkers(lifeDelta, now);
    updateThrows(lifeDelta);
    animateOrchestrator(deltaSeconds, now, lifeDelta);
    animateNodes(now, lifeDelta);
  }
  resumeFollowWhenIdle();
  updateFollow(deltaSeconds);
  controls.update();
  if (graph.layout) updateLabelYield();
  effects.setViewport((renderer.domElement.clientHeight || 600) * renderer.getPixelRatio(), camera);
  effects.update(lifeDelta);
  updateLabelDetail();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  updateTalk();
}

function resize() {
  const width = ui.sceneContainer.clientWidth;
  const height = ui.sceneContainer.clientHeight;
  if (!width || !height) return;
  renderer.setSize(width, height);
  labelRenderer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(ui.sceneContainer);
resize();

// ---------------------------------------------------------------- pointer input

const raycaster = new THREE.Raycaster();
raycaster.params.Line.threshold = 0.18;
const pointer = new THREE.Vector2();
let pointerDown = null;

function pick(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const nodeHit = raycaster.intersectObjects(graph.nodeMeshes, false)[0];
  if (nodeHit) return { taskId: nodeHit.object.userData.taskId };
  const edgeHit = raycaster.intersectObjects(graph.edgeLines.filter((line) => line.visible), false)[0];
  if (edgeHit) return { edge: edgeHit.object.userData.edge };
  return null;
}

function showTooltip(event, contentNodes) {
  const rect = ui.stage.getBoundingClientRect();
  ui.tooltip.replaceChildren(...contentNodes);
  ui.tooltip.hidden = false;
  const left = Math.min(event.clientX - rect.left + 14, rect.width - ui.tooltip.offsetWidth - 8);
  const top = Math.min(event.clientY - rect.top + 14, rect.height - ui.tooltip.offsetHeight - 8);
  ui.tooltip.style.left = `${Math.max(8, left)}px`;
  ui.tooltip.style.top = `${Math.max(8, top)}px`;
}

renderer.domElement.addEventListener("pointermove", (event) => {
  if (event.buttons) return;
  const hit = pick(event);
  const hoveredTaskId = hit?.taskId ?? null;
  if (hoveredTaskId !== app.hoveredTaskId) {
    app.hoveredTaskId = hoveredTaskId;
    updateHighlights();
  }
  renderer.domElement.style.cursor = hit ? "pointer" : "";
  if (hit?.taskId) {
    const node = graph.nodes.get(hit.taskId);
    showTooltip(event, [
      createElement("strong", { text: node.task.id }),
      document.createTextNode(` ${node.task.title}`),
      createElement("div", { className: "muted", text: `${STATUS[node.status].label} · wave ${node.task.wave} · ${shapeText(node)}` }),
    ]);
  } else if (hit?.edge) {
    const usedFor = hit.edge.label ?? (hit.edge.via ? `via ${hit.edge.via}` : "no note on what is used");
    showTooltip(event, [createElement("strong", { text: `${hit.edge.from} → ${hit.edge.to}` }), createElement("div", { className: "muted", text: usedFor })]);
  } else ui.tooltip.hidden = true;
});

renderer.domElement.addEventListener("pointerleave", () => {
  ui.tooltip.hidden = true;
  if (app.hoveredTaskId) {
    app.hoveredTaskId = null;
    updateHighlights();
  }
});

renderer.domElement.addEventListener("pointerdown", (event) => {
  pointerDown = { x: event.clientX, y: event.clientY };
  cameraTween = null;
});

// Any orbit, pan or zoom by hand ends following; the Follow button starts it again, and in Demo it
// also comes back by itself.
controls.addEventListener("start", interruptFollow);
controls.addEventListener("end", () => {
  handMove.active = false;
  handMove.lastAt = performance.now();
});

renderer.domElement.addEventListener("pointerup", (event) => {
  if (!pointerDown || Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) > 5) return;
  pointerDown = null;
  const hit = pick(event);
  if (hit?.taskId) selectTask(hit.taskId === app.selectedTaskId ? null : hit.taskId);
  else if (hit?.edge) selectTask(hit.edge.to);
  else selectTask(null);
  // Picking a task is a choice: following stays off until the Follow button.
  if (app.selectedTaskId) setFollow(false);
});

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLElement && event.target.closest("input, select, textarea")) return;
  if (event.key === "Escape") selectTask(null);
  if ((event.key === "f" || event.key === "F") && !event.metaKey && !event.ctrlKey) {
    setFollow(false);
    fitView("all");
  }
});

// ---------------------------------------------------------------- panel

function currentMilestone() {
  return app.realState?.milestones.find((milestone) => milestone.id === app.milestoneId) ?? null;
}

let pickerSignature = null;
function renderMilestonePicker() {
  const milestones = app.realState?.milestones ?? [];
  const signature = JSON.stringify([milestones.map((milestone) => [milestone.id, milestone.title]), app.milestoneId]);
  if (signature === pickerSignature) return;
  pickerSignature = signature;
  const options = milestones.map((milestone) => createElement("option", { text: `${milestone.id} — ${milestone.title}`, attributes: { value: milestone.id } }));
  if (options.length === 0) options.push(createElement("option", { text: "No milestones in docs/plan", attributes: { value: "" } }));
  ui.milestoneSelect.replaceChildren(...options);
  ui.milestoneSelect.disabled = milestones.length === 0;
  if (app.milestoneId) ui.milestoneSelect.value = app.milestoneId;
}

function renderStatusCounts(milestone, view) {
  const counts = Object.fromEntries(STATUS_ORDER.map((status) => [status, 0]));
  for (const status of view.statuses.values()) counts[status] += 1;
  ui.statusCounts.replaceChildren(
    ...STATUS_ORDER.map((status) =>
      createElement("li", { className: counts[status] ? "" : "is-zero" }, [swatch(STATUS[status].color), createElement("span", { text: STATUS[status].label }), createElement("span", { className: "count", text: String(counts[status]) })]),
    ),
  );

  const widest = milestone.widestWave;
  const facts = [
    ["Tasks", `${milestone.tasks.length} in ${milestone.waves.length} waves`],
    ["Widest wave", widest ? `${widest.size} at once (wave ${widest.wavesOfThisSize?.join(", ") ?? widest.wave})` : "—"],
    ["Longest chain", null],
    ["Schema", `${milestone.tasks.filter((task) => task.schemaChange).length} tasks change it`],
  ];
  const children = [];
  for (const [term, description] of facts) {
    children.push(createElement("dt", { text: term }));
    if (term === "Longest chain") {
      children.push(
        createElement("dd", {}, [
          document.createTextNode(`${milestone.longestChain.length} tasks in a row`),
          createElement("span", { className: "chain", text: milestone.longestChain.tasks.join(" → ") }),
        ]),
      );
    } else children.push(createElement("dd", { text: description }));
  }
  ui.graphFacts.replaceChildren(...children);
}

function shapeText(node) {
  const kind = node.shape.kind;
  return kind === "piece" ? `${KIND_TEXT.piece}: ${node.shape.shapeName}` : KIND_TEXT[kind];
}

function roleText(role) {
  if (role === "landing") return "Verified, waiting to land";
  if (role === "blocked") return "Blocked in its copy";
  if (role === "qa") return `${ROLES.qa.label} ${ROLES.qa.doing}, task by task`;
  return `${ROLES[role].label} ${ROLES[role].doing}`;
}

function renderInFlight(view) {
  if (view.inFlightRows.length === 0) {
    const emptyText = view.source === "demo" ? "Nothing in flight in the simulation right now." : "Nothing in flight. No task has its own copy (git worktree on a task/<ID> branch).";
    ui.inFlight.replaceChildren(createElement("li", {}, [createElement("span", { className: "empty", text: emptyText })]));
    return;
  }
  ui.inFlight.replaceChildren(
    ...view.inFlightRows.map((row) => {
      const color = ROLES[row.role]?.body ?? (row.role === "landing" ? STATUS.QA.color : STATUS.BLOCKED.color);
      const subject = row.role === "qa" ? createElement("span", { className: "qa-ref", text: row.milestone }) : taskButton(row.taskId);
      return createElement("li", {}, [subject, createElement("span", { className: "role" }, [swatch(color, true), document.createTextNode(roleText(row.role))]), createElement("span", { className: "branch", text: row.branch })]);
    }),
  );
}

function renderTaskSelect(milestone) {
  const options = [createElement("option", { text: "Choose a task…", attributes: { value: "" } })];
  for (const task of milestone?.tasks ?? []) options.push(createElement("option", { text: `${task.id} — ${task.title}`, attributes: { value: task.id } }));
  ui.taskSelect.replaceChildren(...options);
  ui.taskSelect.value = app.selectedTaskId ?? "";
}

function renderTaskDetails(milestone, view) {
  const task = milestone?.tasks.find((candidate) => candidate.id === app.selectedTaskId);
  ui.taskSelect.value = task?.id ?? "";
  if (!task) {
    ui.taskDetails.replaceChildren(createElement("p", { className: "muted small", text: "Click a task in the graph, or pick one above, to see what it uses and what uses it." }));
    return;
  }
  const status = view.statuses.get(task.id) ?? task.status;
  const objective = milestone.objectives.find((candidate) => candidate.id === task.objective);
  const inFlightRow = view.inFlightRows.find((row) => row.taskId === task.id);

  const facts = [
    ["Status", createElement("span", { className: "status-pill" }, [swatch(STATUS[status].color), document.createTextNode(STATUS[status].label)])],
    ["Objective", objective ? `${objective.id} — ${objective.title}` : "—"],
    ["Wave", String(task.wave)],
    ["Schema", task.schemaChange ? "Changes it (a migration)" : "No change"],
    ["Shape", graph.nodes.has(task.id) ? shapeText(graph.nodes.get(task.id)) : KIND_TEXT[taskKind(task)]],
    ["In flight", inFlightRow ? `${roleText(inFlightRow.role)} · ${inFlightRow.branch}` : "No"],
    ["File", createElement("span", { className: "mono", text: task.file })],
  ];
  if (view.source === "demo") facts[0][1].append(document.createTextNode(" (simulated)"));
  const factList = createElement(
    "dl",
    { className: "facts" },
    facts.flatMap(([term, description]) => [createElement("dt", { text: term }), typeof description === "string" ? createElement("dd", { text: description }) : createElement("dd", {}, [description])]),
  );

  const dependsItems = task.dependsOn.map((entry) => {
    const usedFor = entry.label ? createElement("span", { className: "used-for", text: ` — ${entry.label}` }) : null;
    if (entry.kind === "task") return createElement("li", {}, [taskButton(entry.reference), usedFor]);
    const members = (entry.resolved ?? []).flatMap((taskId, index) => [index ? document.createTextNode(", ") : null, taskButton(taskId)]);
    return createElement("li", {}, [createElement("span", { className: "mono", text: `${entry.reference}: ` }), ...members, usedFor]);
  });
  for (const external of task.externalDependencies ?? []) {
    dependsItems.push(createElement("li", { className: "muted", text: `${external.taskId} (another milestone, via ${external.via})` }));
  }
  const usedBy = milestone.edges.filter((edge) => edge.from === task.id);
  const usedByItems = usedBy.map((edge) =>
    createElement("li", {}, [taskButton(edge.to), edge.label ? createElement("span", { className: "used-for", text: ` — uses ${edge.label}` }) : edge.via ? createElement("span", { className: "used-for", text: ` — via ${edge.via}` }) : null]),
  );

  ui.taskDetails.replaceChildren(
    createElement("h3", {}, [createElement("span", { className: "mono", text: task.id }), document.createTextNode(task.title)]),
    factList,
    createElement("h4", { text: "Depends on" }),
    dependsItems.length ? createElement("ul", { className: "dependency-list" }, dependsItems) : createElement("p", { className: "muted small", text: "Nothing. It can start in the first wave." }),
    createElement("h4", { text: "Used by" }),
    usedByItems.length ? createElement("ul", { className: "dependency-list" }, usedByItems) : createElement("p", { className: "muted small", text: "No task in this milestone uses it." }),
  );
}

function renderRepoPanel() {
  const state = app.realState;
  ui.planTitle.textContent = state?.plan ? `${state.plan.title}${state.plan.status ? ` · ${state.plan.status}` : ""}` : "No docs/plan/PLAN.md";
  ui.branchName.textContent = state?.git.branch ? `on ${state.git.branch}` : "";
  const commits = state?.git.commits ?? [];
  ui.commits.replaceChildren(
    ...(commits.length
      ? commits.map((commit) => createElement("li", {}, [createElement("span", { className: "hash", text: commit.hash }), createElement("span", { className: "subject", text: commit.subject })]))
      : [createElement("li", { className: "muted empty", text: "No commits read." })]),
  );
  const warnings = state?.warnings ?? [];
  ui.warningsSummary.textContent = warnings.length ? `Parser warnings (${warnings.length})` : "Parser warnings (none)";
  ui.warningsList.replaceChildren(...warnings.map((warning) => createElement("li", { text: warning })));
}

function renderConnection() {
  const time = app.lastFetchAt ? app.lastFetchAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";
  ui.connection.classList.toggle("is-ok", app.lastFetchOk === true);
  ui.connection.classList.toggle("is-error", app.lastFetchOk === false);
  if (app.lastFetchOk === false) ui.connection.textContent = "Server not reachable, retrying";
  else ui.connection.textContent = app.lastFetchOk ? `Repo read ${time}` : "Connecting…";
}

// Re-rendering replaces the buttons in the panel; put keyboard focus back on the same one.
function rememberPanelFocus() {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !active.closest(".panel")) return null;
  const container = active.closest("[id]");
  return container ? { containerId: container.id, text: active.textContent, tagName: active.tagName } : null;
}

function restorePanelFocus(remembered) {
  if (!remembered || document.activeElement?.closest?.(".panel")) return;
  const container = document.getElementById(remembered.containerId);
  const match = [...(container?.querySelectorAll(remembered.tagName) ?? [])].find((element) => element.textContent === remembered.text);
  match?.focus();
}

function renderPanel() {
  const remembered = rememberPanelFocus();
  renderPanelContent();
  restorePanelFocus(remembered);
}

function renderPanelContent() {
  const milestone = currentMilestone();
  renderConnection();
  renderRepoPanel();
  if (!milestone || !app.view) {
    ui.milestoneMeta.textContent = "";
    ui.statusCounts.replaceChildren(createElement("li", { className: "is-zero", text: "No milestone to show." }));
    ui.graphFacts.replaceChildren();
    ui.inFlight.replaceChildren();
    ui.taskDetails.replaceChildren();
    return;
  }
  ui.milestoneMeta.textContent = [milestone.status, `${milestone.mode} mode`, milestone.directory].filter(Boolean).join(" · ");
  renderStatusCounts(milestone, app.view);
  renderInFlight(app.view);
  renderTaskDetails(milestone, app.view);
}

function renderLegend() {
  const items = [
    ...STATUS_ORDER.map((status) => [swatch(STATUS[status].color), STATUS[status].label]),
    [swatch(STATUS.TODO.color), "Rough rock: a task not started. Building knocks the rock off until its piece shows"],
    [swatch("#94A3B8", true), "Stacked discs: changes the schema. Panel: a UI task. Lens or prism: research"],
    [swatch(STATUS.DONE.color), "Polished piece with a check mark: passed its check"],
    [swatch(STATUS.REWORK.color), "Glowing seam: failed its check, the reworker is fixing it"],
    [swatch("#94A3B8", true), "Ring on the floor: how far the current step is"],
    [createElement("span", { className: "line-sample", style: { background: COLORS.edge } }), "Arrow: from a task to the task that uses it"],
    [createElement("span", { className: "line-sample", style: { background: COLORS.edgeIn } }), "Selected task: what it depends on"],
    [createElement("span", { className: "line-sample", style: { background: COLORS.edgeOut } }), "Selected task: what uses it"],
    ...Object.entries(ROLES).map(([, role]) => [swatch(role.body, true), role.label]),
    [swatch(COLORS.landing, true), "Marker above a task: verified in its copy, waiting to land"],
    [swatch(ROLES.qa.body, true), "QA agent: walks a finished milestone task by task like a real user, a magnifier glint at each look"],
    [swatch(COLORS.cross, true), "Coral marker above a task: the QA agent found something to fix; it goes back to rework"],
  ];
  ui.legend.replaceChildren(...items.map(([sample, text]) => createElement("li", {}, [sample, createElement("span", { text })])));
}

// ---------------------------------------------------------------- mode and data

function showMilestone(milestoneId, { refit = true } = {}) {
  app.milestoneId = milestoneId;
  const milestone = currentMilestone();
  if (app.selectedTaskId && !milestone?.tasks.some((task) => task.id === app.selectedTaskId)) app.selectedTaskId = null;
  rebuildGraph(milestone);
  renderTaskSelect(milestone);
  ui.sceneMessage.hidden = Boolean(milestone && milestone.tasks.length);
  ui.sceneMessage.textContent = !app.realState?.milestones.length ? "No milestones in docs/plan yet. Plan one with /plan-milestone." : "This milestone has no task files yet.";
  if (!milestone) {
    app.view = null;
    renderPanel();
    return;
  }
  if (app.mode === "demo") app.demo = createDemo(milestone);
  applyView(app.mode === "demo" ? viewFromDemo(app.demo) : viewFromRealState(app.realState, milestone), { instant: true });
  if (refit) {
    fitView("start", { instant: true });
    // Start the orchestrator above the part in view rather than gliding in from the middle.
    const { minX, maxX } = graph.layout.bounds;
    graph.orchestrator.group.position.x = THREE.MathUtils.clamp(controls.target.x, minX, maxX);
  }
}

function setMode(mode) {
  app.mode = mode;
  const demoOn = mode === "demo";
  ui.modeLive.setAttribute("aria-pressed", String(!demoOn));
  ui.modeDemo.setAttribute("aria-pressed", String(demoOn));
  ui.demoControls.hidden = !demoOn;
  ui.demoBadge.hidden = !demoOn;
  ui.stage.classList.toggle("is-demo", demoOn);
  document.title = demoOn ? "DEMO · plan-view" : "plan-view";
  const milestone = currentMilestone();
  // Switching modes swaps everything at once: no walking out of the old state.
  clearWorkers();
  app.demo = demoOn && milestone ? createDemo(milestone) : null;
  if (milestone) applyView(demoOn ? viewFromDemo(app.demo) : viewFromRealState(app.realState, milestone), { instant: true });
  // The demo is there to be watched: it opens on the platform, already above the first tasks, and the
  // camera follows the work from there. Live keeps the view the person set.
  if (demoOn && graph.orchestrator) graph.orchestrator.group.position.x = orchestratorHomeX();
  setFollow(demoOn, { cut: true });
}

async function pollState() {
  try {
    const response = await fetch("/state.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const state = await response.json();
    app.lastFetchOk = true;
    app.lastFetchAt = new Date();
    const firstLoad = app.realState === null;
    app.realState = state;
    if (firstLoad) await loadFigureTemplates(state.assets ?? []);

    if (!state.milestones.some((milestone) => milestone.id === app.milestoneId)) {
      renderMilestonePicker();
      showMilestone(state.milestones[0]?.id ?? null);
      // The example plan has no run of its own, so it opens in the simulated run.
      if (firstLoad && state.example) setMode("demo");
      return;
    }
    renderMilestonePicker();
    const milestone = currentMilestone();
    if (graphSignature(milestone) !== graph.signature) {
      showMilestone(milestone.id, { refit: false });
      return;
    }
    if (app.mode === "live") {
      const view = viewFromRealState(state, milestone);
      if (viewKey(view) !== viewKey(app.view)) applyView(view);
      else {
        renderConnection();
        renderRepoPanel();
      }
    } else {
      renderConnection();
      renderRepoPanel();
    }
  } catch (error) {
    app.lastFetchOk = false;
    renderConnection();
    if (!app.realState) {
      ui.sceneMessage.hidden = false;
      ui.sceneMessage.textContent = `Could not read /state.json (${error.message}). Is the plan-view server running?`;
    }
  }
}

// ---------------------------------------------------------------- wiring

ui.milestoneSelect.addEventListener("change", () => showMilestone(ui.milestoneSelect.value));
ui.modeLive.addEventListener("click", () => setMode("live"));
ui.modeDemo.addEventListener("click", () => setMode("demo"));
ui.fitButton.addEventListener("click", () => {
  setFollow(false);
  fitView("all");
});
ui.followButton.addEventListener("click", () => setFollow(!app.follow));
ui.taskSelect.addEventListener("change", () => selectTask(ui.taskSelect.value || null, { focusCamera: true }));
ui.agentsRange.addEventListener("input", () => {
  app.agentsLimit = Number(ui.agentsRange.value);
  ui.agentsOutput.textContent = ui.agentsRange.value;
});
ui.talkToggle.addEventListener("change", () => {
  app.showTalk = ui.talkToggle.checked;
  if (!app.showTalk) for (const entry of [...graph.talk]) dropTalk(entry);
});
ui.speedSelect.addEventListener("change", () => {
  app.demoSpeed = Number(ui.speedSelect.value);
});
ui.demoRestart.addEventListener("click", () => setMode("demo"));
app.agentsLimit = Number(ui.agentsRange.value);
app.demoSpeed = Number(ui.speedSelect.value);
app.showTalk = ui.talkToggle.checked;

renderLegend();
renderConnection();
renderer.setAnimationLoop(renderFrame);
await pollState();
setInterval(pollState, POLL_INTERVAL_MS);

// Lets a test script wait until the first frame with the graph has been drawn.
window.planView = {
  get ready() {
    return Boolean(app.realState) && (graph.nodes.size > 0 || !currentMilestone());
  },
  get mode() {
    return app.mode;
  },
  workers: () =>
    [...graph.workers.values()]
      .filter((worker) => !GONE_STATES.has(worker.state))
      .map((worker) => ({ taskId: worker.taskId, role: worker.role, state: worker.state, stateTime: worker.stateTime })),
  // Every worker with its life-cycle state, for a script that waits for a moment to capture.
  lifeCycle: () => [...graph.workers.values()].map((worker) => ({ id: worker.id, taskId: worker.taskId, role: worker.role, walker: worker.walker ?? null, state: worker.state, stateTime: worker.stateTime, action: worker.animator.action, clip: worker.animator.ownClip, antenna: worker.animator.antenna ? Number(worker.animator.antenna.level.toFixed(2)) : null })),
  // The speech bubbles on screen, and the QA agent's inputs in the air.
  talk: () => graph.talk.map((entry) => ({ text: entry.bubble.textContent, hidden: entry.bubble.style.visibility === "hidden" })),
  throws: () => graph.throws.map((card) => ({ label: card.label, phase: card.phase })),
  demoCheck: () => app.demo?.check?.state ?? null,
  nodes: () =>
    [...graph.nodes.values()].map((node) => ({ taskId: node.task.id, status: node.status, kind: node.shape.kind, shape: node.shape.shapeName, fragments: node.shape.visibleFragments, seam: node.seam })),
  hits: () => app.hits,
  // Renderer counters, to check that removed figures and effects are disposed.
  stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, workers: graph.workers.size }),
  figures: () => Object.fromEntries(Object.keys(ROLES).map((role) => [role, { source: figureSource(role), clips: figureClipNames(role) }])),
  // Freezes the scene (simulation, life cycle, effects) so a moment can be captured.
  get following() {
    return app.follow;
  },
  // The worker the follow camera is on, if any.
  followed: () => director.subjectId,
  pause: (paused = true) => {
    app.paused = paused;
  },
  // Points the camera at a task, at "platform", or at "worker:<id>", from the usual angle.
  look(target, distance = 9) {
    setFollow(false);
    let position = null;
    if (target === "platform") position = graph.orchestrator?.group.position.clone().add(new THREE.Vector3(0, 1.1, 0.4));
    else if (String(target).startsWith("worker:")) position = graph.workers.get(Number(String(target).slice(7)))?.figure.position.clone().add(new THREE.Vector3(0, 0.8, 0));
    else if (graph.layout?.positions.has(target)) position = graph.layout.positions.get(target).clone().setY(0.6);
    if (position) moveCamera(position, distance, true);
  },
  select: (taskId) => selectTask(taskId),
  selectedTaskId: () => app.selectedTaskId,
  // Where a task's node is on screen, in client pixels, so a script can click it.
  screenPosition(taskId) {
    const node = graph.nodes.get(taskId);
    if (!node) return null;
    const projected = node.mesh.position.clone().project(camera);
    const rect = renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((projected.x + 1) / 2) * rect.width, y: rect.top + ((1 - projected.y) / 2) * rect.height };
  },
};
