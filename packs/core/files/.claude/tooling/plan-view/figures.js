// plan-view figures: the orchestrator, the three workers and the QA agent, from assets/<role>.glb when present,
// otherwise a primitive robot. Every figure gets an animator that plays the model's clips when it has
// them and a procedural stand-in for each action it lacks.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

export const ROLES = {
  orchestrator: { body: "#EDE6D6", accent: "#F4D58D", label: "Orchestrator", emblemSides: 6, height: 2.7 },
  implementer: { body: "#F59E0B", accent: "#FDE7B0", label: "Implementer", emblemSides: 4, doing: "building", height: 1.9 },
  verifier: { body: "#2DD4BF", accent: "#C9F7EF", label: "Verifier", emblemSides: 0, doing: "checking", height: 2.1 },
  reworker: { body: "#F87171", accent: "#FDE0E0", label: "Reworker", emblemSides: 3, doing: "fixing", height: 1.5 },
  // Walks a finished milestone like its real users would, task by task, and tries to break it.
  qa: { body: "#8E4FC4", accent: "#C6F36B", label: "QA agent", emblemSides: 5, doing: "testing the milestone like a real user", height: 2.05 },
};

// Clip names are matched without regard to case or separators ("Armature|Run" reads as "run").
export const CLIP_ALIASES = {
  idle: ["idle", "idleloop", "breathing"],
  run: ["run", "running", "jog", "sprint"],
  walk: ["walk", "walking"],
  jump: ["jump", "jumping", "jumpdown", "hop"],
  work: ["work", "working", "hammer", "hammering", "punch", "attack", "strike", "scan", "fix"],
  summon: ["summon", "cast", "conjure", "spell"],
  approve: ["approve", "thumbsup", "yes", "nod"],
  // The QA agent found something that breaks, and sends it back ("no", a finger wag).
  alert: ["alert", "alarm", "surprised", "found", "shocked"],
  refuse: ["reject", "refuse", "no", "wag", "fingerwag", "shake", "headshake"],
};

// When a worker's work cycle lands its blow, as a fraction of one cycle. `clipHitAt` applies while the
// model's own `work` clip plays (the motion-captured hammer swing of 1.79 s lands at 0.84 of it), `hitAt` to the procedural stand-in. `cycleSeconds` is the length of one procedural
// cycle; `clipSpeed` plays the work clip faster or slower. `clipBeats` is how many cycles one pass of
// the clip holds: the reworker kneels and works with its hands for 6.9 s, which is eight taps.
// Tune these after replacing a model.
export const HIT_TIMING = {
  implementer: { cycleSeconds: 0.8, hitAt: 0.42, clipHitAt: 0.84, clipSpeed: 1, clipBeats: 1 },
  reworker: { cycleSeconds: 0.46, hitAt: 0.5, clipHitAt: 0.5, clipSpeed: 1, clipBeats: 8 },
  verifier: { cycleSeconds: 2.6, hitAt: 0.5, clipHitAt: 0.5, clipSpeed: 1, clipBeats: 1 },
  orchestrator: { cycleSeconds: 2, hitAt: 0.5, clipHitAt: 0.5, clipSpeed: 1, clipBeats: 1 },
  // A slow, close look through the magnifier. Its own clip crouches and looks around for 5.83 s; the
  // glint fires at the lowest, closest point (0.79 of the clip), and at the middle of a procedural sweep.
  qa: { cycleSeconds: 2.8, hitAt: 0.5, clipHitAt: 0.79, clipSpeed: 1, clipBeats: 1 },
};

// The QA agent's antenna: the ball's radius as a share of the model's height, the glow's size in radii,
// and how fast it blinks when the agent finds something.
const ANTENNA = { radiusShare: 0.018, glowRadii: 5, blinkRate: 15, steadyPulse: 2.6, light: 1.6 };

// The point of the summon clip where the hands are highest; the light column peaks there.
export const SUMMON_PEAK = 0.72;

let antennaTexture = null;
function antennaGlowTexture() {
  if (antennaTexture) return antennaTexture;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.25, "rgba(255,255,255,0.85)");
  gradient.addColorStop(0.6, "rgba(255,255,255,0.25)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  antennaTexture = new THREE.CanvasTexture(canvas);
  antennaTexture.userData = { keep: true };
  return antennaTexture;
}

const CROSSFADE_SECONDS = 0.18;
// Actions that play once and hold their last pose; the page gives each the time it should take.
const ONE_SHOT_ACTIONS = ["crouch", "jump", "land", "summon", "approve", "alert", "refuse"];
// A jump clip's lead-in counts as a crouch only when it is long enough to see.
const MIN_CROUCH_SECONDS = 0.12;
const templates = {};

// ---------------------------------------------------------------- loading

function normalizedClipName(name) {
  return name.toLowerCase().split("|").pop().replace(/[^a-z]/g, "");
}

function findHipsTrack(clip) {
  return clip.tracks.find((track) => /(^|[.:|/])?hips\.position$/i.test(track.name) || /hips.*\.position$/i.test(track.name));
}

// A jump clip that stays on its spot: the hips dip (the crouch), rise above where they stood (the
// flight) and dip again (the landing). The rise is taken out, because the page draws the arc; the
// crouch, the takeoff and the landing are kept as times.
function inPlaceJumpTiming(track, clip) {
  const { times, values } = track;
  const height = (index) => values[index * 3 + 1];
  const standing = height(0);
  const margin = (Math.abs(standing) || 1) * 0.03;
  let apex = 0;
  for (let index = 1; index < times.length; index += 1) if (height(index) > height(apex)) apex = index;
  // No flight to find: play all of it over the arc.
  if (height(apex) - standing < margin * 3) return { start: 0, takeoff: 0, landing: clip.duration * 0.6, end: clip.duration };
  let takeoff = apex;
  while (takeoff > 0 && height(takeoff - 1) > standing) takeoff -= 1;
  let landing = apex;
  while (landing < times.length - 1 && height(landing + 1) > standing) landing += 1;
  let start = takeoff;
  while (start > 0 && height(start - 1) < standing - margin) start -= 1;
  for (let index = takeoff; index <= landing; index += 1) values[index * 3 + 1] = standing;
  return { start: times[start], takeoff: times[takeoff], landing: times[landing], end: Math.min(clip.duration, times[landing] + 0.7) };
}

// The figure's position is driven by the page, so a clip must not move it off its spot: the horizontal
// part of the hips track is pinned to the rest pose. A jump clip either stays on its spot (above) or
// starts on a ledge and lands lower; that drop is taken out too (the page draws the real arc) and its
// takeoff and landing times are kept.
function prepareClips(animations, restHips) {
  const timing = {};
  for (const clip of animations) {
    const track = findHipsTrack(clip);
    const isJump = CLIP_ALIASES.jump.includes(normalizedClipName(clip.name));
    if (!track) {
      if (isJump) timing.jump = { start: 0, takeoff: 0, landing: clip.duration * 0.6, end: clip.duration };
      continue;
    }
    const { times, values } = track;
    const hipsHeight = Math.abs(values[1]) || 1;
    const forwardTravel = Math.abs(values[values.length - 1] - values[2]);
    if (isJump && forwardTravel < hipsHeight * 0.15) timing.jump = inPlaceJumpTiming(track, clip);
    else if (isJump && times.length > 4) {
      const startZ = values[2];
      const travel = forwardTravel;
      let takeoffIndex = 0;
      while (takeoffIndex < times.length - 1 && Math.abs(values[takeoffIndex * 3 + 2] - startZ) < travel * 0.08) takeoffIndex += 1;
      let landingIndex = takeoffIndex;
      for (let index = takeoffIndex; index < times.length; index += 1) {
        if (values[index * 3 + 1] < values[landingIndex * 3 + 1]) landingIndex = index;
      }
      const takeoff = Math.max(0, times[takeoffIndex] - 0.08);
      const landing = times[landingIndex];
      const ledge = values[takeoffIndex * 3 + 1] - values[values.length - 2];
      for (let index = 0; index < times.length; index += 1) {
        const progress = THREE.MathUtils.smoothstep(times[index], takeoff, landing);
        values[index * 3 + 1] -= ledge * (1 - progress);
      }
      timing.jump = { start: 0, takeoff, landing, end: Math.min(clip.duration, landing + 0.6) };
    }
    for (let index = 0; index < times.length; index += 1) {
      values[index * 3] = restHips.x;
      values[index * 3 + 2] = restHips.z;
    }
  }
  return timing;
}

// Where a clip makes the figure look, on average, relative to its idle pose (radians, + towards +x).
// Read from the head bones (Head → headfront, or the head's own forward axis), sampled over the clip.
function measureLookYaw(template, clip) {
  const { scene, animations } = template;
  const head = scene.getObjectByName("Head") ?? null;
  if (!head) return 0;
  const front = scene.getObjectByName("headfront");
  const idleClip = animations.find((candidate) => CLIP_ALIASES.idle.includes(normalizedClipName(candidate.name)));
  const mixer = new THREE.AnimationMixer(scene);
  const headPosition = new THREE.Vector3();
  const frontPosition = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  function meanYaw(sampledClip) {
    mixer.stopAllAction();
    mixer.clipAction(sampledClip).play();
    let sine = 0;
    let cosine = 0;
    for (let index = 0; index < 24; index += 1) {
      mixer.setTime((sampledClip.duration * index) / 24);
      scene.updateMatrixWorld(true);
      let direction;
      if (front) direction = front.getWorldPosition(frontPosition).sub(head.getWorldPosition(headPosition));
      else direction = new THREE.Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(quaternion));
      const yaw = Math.atan2(direction.x, direction.z);
      sine += Math.sin(yaw);
      cosine += Math.cos(yaw);
    }
    return Math.atan2(sine, cosine);
  }
  const lookYaw = meanYaw(clip) - (idleClip ? meanYaw(idleClip) : 0);
  mixer.stopAllAction();
  mixer.uncacheRoot(scene);
  return Math.atan2(Math.sin(lookYaw), Math.cos(lookYaw));
}

function markShared(object) {
  object.traverse((child) => {
    if (child.geometry) child.geometry.userData.keep = true;
  });
}

// Height and ground line of a model in its idle pose (a skinned model's plain bounding box is its
// bind pose and can be far off, so the posed vertices are measured).
function measureTemplate(template) {
  const { scene, animations } = template;
  let mixer = null;
  const idleClip = animations.find((clip) => CLIP_ALIASES.idle.includes(normalizedClipName(clip.name)));
  if (template.skinned && idleClip) {
    mixer = new THREE.AnimationMixer(scene);
    mixer.clipAction(idleClip).play();
    mixer.setTime(0);
  }
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene, true);
  if (mixer) {
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
  }
  return { height: Math.max(0.01, box.max.y - box.min.y), ground: box.min.y, centerX: (box.min.x + box.max.x) / 2, centerZ: (box.min.z + box.max.z) / 2 };
}

// The QA agent's antenna ball, the highest point of the model in its rest pose: its centre in the head
// bone's own space (so it follows every clip) and its radius, both in the template's units.
function measureAntenna(template) {
  const { scene } = template;
  scene.updateMatrixWorld(true);
  const head = scene.getObjectByName("Head");
  if (!head) return null;
  const top = new THREE.Vector3(0, -Infinity, 0);
  const vertex = new THREE.Vector3();
  scene.traverse((child) => {
    if (!child.isSkinnedMesh) return;
    const positions = child.geometry.attributes.position;
    for (let index = 0; index < positions.count; index += 1) {
      vertex.fromBufferAttribute(positions, index);
      child.applyBoneTransform(index, vertex);
      child.localToWorld(vertex);
      if (vertex.y > top.y) top.copy(vertex);
    }
  });
  if (!Number.isFinite(top.y)) return null;
  const radius = template.measure.height * ANTENNA.radiusShare;
  const center = top.clone().setY(top.y - radius);
  return { local: head.worldToLocal(center), radius };
}

export async function loadFigureTemplates(assetNames) {
  const loader = new GLTFLoader();
  await Promise.all(
    Object.keys(ROLES)
      .filter((role) => assetNames.includes(`${role}.glb`) && !templates[role])
      .map(async (role) => {
        try {
          const gltf = await loader.loadAsync(`/assets/${role}.glb`);
          let skinned = false;
          gltf.scene.traverse((child) => {
            if (child.isSkinnedMesh) skinned = true;
          });
          const hips = gltf.scene.getObjectByName("Hips") ?? gltf.scene.getObjectByProperty("isBone", true);
          const restHips = hips ? hips.position.clone() : new THREE.Vector3();
          const template = { scene: gltf.scene, animations: gltf.animations, skinned, timing: {} };
          if (skinned) template.timing = prepareClips(gltf.animations, restHips);
          template.measure = measureTemplate(template);
          // The verifier's and the QA agent's work clips look around; the average gaze is turned back onto the task.
          const workClip = gltf.animations.find((clip) => CLIP_ALIASES.work.includes(normalizedClipName(clip.name)));
          if (skinned && (role === "verifier" || role === "qa") && workClip) template.timing.workLookYaw = measureLookYaw(template, workClip);
          if (skinned && role === "qa") template.antenna = measureAntenna(template);
          markShared(gltf.scene);
          templates[role] = template;
        } catch (error) {
          console.warn(`plan-view: assets/${role}.glb could not be loaded; using the built-in figure`, error);
        }
      }),
  );
}

export function figureSource(role) {
  const template = templates[role];
  if (!template) return "primitive";
  return template.skinned && template.animations.length ? "rigged" : "static";
}

export function figureClipNames(role) {
  return (templates[role]?.animations ?? []).map((clip) => clip.name);
}

// ---------------------------------------------------------------- primitive figure and tools

function makeTool(roleKey) {
  const role = ROLES[roleKey];
  const metal = new THREE.MeshStandardMaterial({ color: "#CBD5E1", roughness: 0.35, metalness: 0.6 });
  const grip = new THREE.MeshStandardMaterial({ color: "#5B4636", roughness: 0.8 });
  const glow = new THREE.MeshStandardMaterial({ color: role.body, emissive: role.body, emissiveIntensity: 1.2 });
  const tool = new THREE.Group();
  if (roleKey === "implementer") {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), grip);
    handle.position.y = -0.1;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.08), metal);
    head.position.y = -0.27;
    tool.add(handle, head);
    tool.userData.tip = new THREE.Vector3(0, -0.3, 0);
  } else if (roleKey === "verifier") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.06), metal);
    body.position.y = -0.08;
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16), glow);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, -0.12, 0.04);
    tool.add(body, lens);
    tool.userData.tip = new THREE.Vector3(0, -0.12, 0.06);
  } else if (roleKey === "reworker") {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.24, 0.02), metal);
    shaft.position.y = -0.1;
    const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.018, 6, 14, Math.PI * 1.5), metal);
    jaw.position.y = -0.24;
    tool.add(shaft, jaw);
    tool.userData.tip = new THREE.Vector3(0, -0.26, 0);
  } else if (roleKey === "qa") {
    // A magnifying glass: brass handle and ring, a lens that glints.
    const brass = new THREE.MeshStandardMaterial({ color: "#C8963A", roughness: 0.35, metalness: 0.7 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.18, 8), grip);
    handle.position.y = -0.07;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.016, 8, 24), brass);
    ring.position.y = -0.24;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), new THREE.MeshStandardMaterial({ color: "#BDF5EE", emissive: "#7FE7DA", emissiveIntensity: 0.6, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    lens.position.y = -0.24;
    tool.add(handle, ring, lens);
    tool.userData.tip = new THREE.Vector3(0, -0.24, 0);
  }
  return tool;
}

function makePrimitiveFigure(roleKey) {
  const role = ROLES[roleKey];
  const group = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: role.body, roughness: 0.5, metalness: 0.12 });
  const shellMaterial = new THREE.MeshStandardMaterial({ color: "#E7E2D6", roughness: 0.45, metalness: 0.08 });
  const jointMaterial = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.6 });
  const visorMaterial = new THREE.MeshStandardMaterial({ color: "#0B1015", roughness: 0.25, metalness: 0.3 });
  const accentMaterial = new THREE.MeshStandardMaterial({ color: role.accent, emissive: role.accent, emissiveIntensity: 0.55, roughness: 0.4 });
  const eyeColor = roleKey === "orchestrator" ? role.accent : role.body;
  const eyeMaterial = new THREE.MeshStandardMaterial({ color: eyeColor, emissive: eyeColor, emissiveIntensity: 0.9 });

  const legs = [-0.09, 0.09].map((x) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.26, 10), jointMaterial);
    leg.geometry.translate(0, -0.13, 0);
    leg.position.set(x, 0.26, 0);
    group.add(leg);
    return leg;
  });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.28, 6, 16), bodyMaterial);
  torso.position.y = 0.6;
  group.add(torso);
  const arms = [-0.29, 0.29].map((x) => {
    const arm = new THREE.Group();
    const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 4, 8), shellMaterial);
    limb.position.y = -0.12;
    arm.add(limb);
    arm.position.set(x, 0.78, 0);
    group.add(arm);
    return arm;
  });
  const head = new THREE.Group();
  head.position.y = 1.1;
  const skull = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.3, 0.36, 2, 0.08), shellMaterial);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.02), visorMaterial);
  visor.position.set(0, 0.01, 0.181);
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.026, 0.012), eyeMaterial);
  eyes.position.set(0, 0.012, 0.193);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6), jointMaterial);
  antenna.position.y = 0.21;
  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), accentMaterial);
  antennaTip.position.y = 0.29;
  head.add(skull, visor, eyes, antenna, antennaTip);
  group.add(head);

  // The emblem tells the roles apart without relying on colour alone: square, ring, triangle, hexagon, pentagon.
  const emblemGeometry = role.emblemSides === 0 ? new THREE.RingGeometry(0.055, 0.09, 24) : new THREE.CircleGeometry(0.09, role.emblemSides);
  const emblem = new THREE.Mesh(emblemGeometry, roleKey === "orchestrator" ? accentMaterial : shellMaterial);
  emblem.position.set(0, 0.66, 0.215);
  if (role.emblemSides === 4) emblem.rotation.z = Math.PI / 4;
  group.add(emblem);

  let halo = null;
  if (roleKey === "orchestrator") {
    halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 8, 40), accentMaterial);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.5;
    group.add(halo);
  }

  let tool = null;
  if (roleKey !== "orchestrator") {
    tool = makeTool(roleKey);
    tool.position.y = -0.24;
    arms[0].add(tool);
  }
  group.userData.parts = { legs, arms, head, halo, tool };
  return group;
}

// ---------------------------------------------------------------- figure

function findHand(model, side) {
  const pattern = side === "left" ? /^(mixamorig:?)?left_?hand$|hand[._]?l$/i : /^(mixamorig:?)?right_?hand$|hand[._]?r$/i;
  let found = null;
  model.traverse((child) => {
    if (!found && child.isBone && pattern.test(child.name)) found = child;
  });
  return found;
}

// figure (placed and turned by the page) → body (procedural motion, origin at the feet) → model.
export function makeFigure(roleKey, height = ROLES[roleKey].height) {
  const figure = new THREE.Group();
  const body = new THREE.Group();
  figure.add(body);
  const template = templates[roleKey];
  let model;
  let parts = {};
  let mixer = null;
  let clips = {};
  let jumpTiming = null;
  let emitter = null;
  let otherHand = null;
  let antenna = null;
  const clipYaw = {};

  if (template) {
    model = template.skinned ? cloneSkinned(template.scene) : template.scene.clone(true);
    const scale = height / template.measure.height;
    model.scale.multiplyScalar(scale);
    model.position.set(-template.measure.centerX * scale, -template.measure.ground * scale, -template.measure.centerZ * scale);
    if (template.skinned && template.animations.length) {
      mixer = new THREE.AnimationMixer(model);
      for (const [action, aliases] of Object.entries(CLIP_ALIASES)) {
        const clip = template.animations.find((candidate) => aliases.includes(normalizedClipName(candidate.name)));
        if (clip) clips[action] = mixer.clipAction(clip);
      }
      jumpTiming = template.timing.jump ?? null;
      // Only the verifier's look-around work clip is turned back: a hammer clip faces forward at the
      // moment of impact, which is what matters for the builder and the reworker.
      if (Math.abs(template.timing.workLookYaw ?? 0) > 0.2) clipYaw.work = template.timing.workLookYaw;
      // The verifier's light, the QA agent's magnifier and the workers' tools sit in a hand.
      emitter = roleKey === "verifier" || roleKey === "qa" ? findHand(model, "left") : findHand(model, "right");
      if (roleKey === "qa") otherHand = findHand(model, "right");
      if (roleKey === "qa" && template.antenna) {
        const headBone = model.getObjectByName("Head");
        if (headBone) antenna = { anchor: headBone, local: template.antenna.local.clone(), radius: (template.antenna.radius / template.measure.height) * height };
      }
    }
  } else {
    model = makePrimitiveFigure(roleKey);
    model.scale.setScalar(height / 1.4);
    parts = model.userData.parts;
    emitter = parts.tool ?? null;
    if (roleKey === "qa" && parts.head) antenna = { anchor: parts.head, local: new THREE.Vector3(0, 0.29, 0), radius: 0.035 * (height / 1.4) };
  }
  body.add(model);

  // Own material copies, so one figure can fade without fading the others.
  const materials = [];
  model.traverse((child) => {
    if (!child.material) return;
    child.material = [].concat(child.material).map((material) => material.clone());
    if (child.material.length === 1) child.material = child.material[0];
    materials.push(...[].concat(child.material));
    child.castShadow = false;
  });

  figure.userData.animator = new FigureAnimator({ role: roleKey, figure, body, parts, mixer, clips, jumpTiming, materials, emitter, otherHand, antenna, height, clipYaw });
  return figure;
}

// ---------------------------------------------------------------- animator

function ease(progress) {
  return progress < 0.5 ? 2 * progress * progress : 1 - (-2 * progress + 2) ** 2 / 2;
}

class FigureAnimator {
  constructor({ role, figure, body, parts, mixer, clips, jumpTiming, materials, emitter, otherHand = null, antenna = null, height, clipYaw = {} }) {
    Object.assign(this, { role, figure, body, parts, mixer, clips, jumpTiming, materials, emitter, otherHand, height, clipYaw });
    this.antenna = antenna ? this.makeAntennaGlow(antenna) : null;
    this.glow = 0;
    this.baseEmissive = materials.map((material) => ({ color: material.emissive?.clone() ?? null, intensity: material.emissiveIntensity ?? 0 }));
    this.action = null;
    this.actionTime = 0;
    this.duration = 1;
    this.activeClip = null;
    this.ownClip = false;
    this.previousPhase = 0;
    this.opacity = 1;
    this.toolShown = 1;
  }

  get rigged() {
    return Boolean(this.mixer);
  }

  hasClip(action) {
    return Boolean(this.resolveClip(action).own);
  }

  resolveClip(action) {
    const { clips } = this;
    const timing = this.jumpTiming;
    if (action === "walk") return { clip: clips.walk ?? clips.run, own: Boolean(clips.walk ?? clips.run) };
    // The crouch is the jump clip's lead-in, when it has one.
    if (action === "crouch" && clips.jump && timing && timing.takeoff - timing.start >= MIN_CROUCH_SECONDS) return { clip: clips.jump, own: true };
    if (action === "land" || action === "jump") return { clip: clips.jump, own: Boolean(clips.jump && timing) };
    if (clips[action]) return { clip: clips[action], own: true };
    return { clip: clips.idle ?? null, own: false };
  }

  // `duration` fits a one-shot clip (crouch, jump, land, summon, approve) into the time the page gives it.
  play(action, { duration = 1 } = {}) {
    if (this.action === action) return;
    const previous = this.action;
    this.action = action;
    this.actionTime = 0;
    this.duration = duration;
    this.previousPhase = 0;
    if (!this.mixer) return;
    const { clip, own } = this.resolveClip(action);
    this.ownClip = own;
    if (!clip) return;

    // Landing continues the jump clip from where the flight left it.
    if (action === "land" && previous === "jump" && this.activeClip === clip && this.jumpTiming) {
      clip.timeScale = (this.jumpTiming.end - this.jumpTiming.landing) / duration;
      return;
    }
    const loopSpeed = action === "walk" ? 0.6 : action === "work" ? HIT_TIMING[this.role].clipSpeed : 1;
    const once = own && ONE_SHOT_ACTIONS.includes(action);
    if (clip === this.activeClip && !once) {
      clip.timeScale = loopSpeed;
      return;
    }

    clip.reset();
    clip.enabled = true;
    clip.setEffectiveWeight(1);
    clip.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    clip.clampWhenFinished = once;
    const length = clip.getClip().duration;
    if (action === "crouch" && once) {
      clip.time = this.jumpTiming.start;
      clip.timeScale = (this.jumpTiming.takeoff - this.jumpTiming.start) / duration;
    } else if (action === "jump" && this.jumpTiming) {
      clip.time = this.jumpTiming.takeoff;
      clip.timeScale = (this.jumpTiming.landing - this.jumpTiming.takeoff) / duration;
    } else if (action === "land" && this.jumpTiming) {
      clip.time = this.jumpTiming.landing;
      clip.timeScale = (this.jumpTiming.end - this.jumpTiming.landing) / duration;
    } else if (once) clip.timeScale = length / duration;
    else clip.timeScale = loopSpeed;
    clip.play();
    if (this.activeClip && this.activeClip !== clip) this.activeClip.crossFadeTo(clip, CROSSFADE_SECONDS, false);
    this.activeClip = clip;
  }

  // Fraction of the current work cycle, from the clip when the model has one.
  cyclePhase() {
    const { cycleSeconds, clipBeats } = HIT_TIMING[this.role];
    if (this.ownClip && this.activeClip) {
      const length = this.activeClip.getClip().duration;
      const clipPhase = (((this.activeClip.time % length) + length) % length) / length;
      return (clipPhase * clipBeats) % 1;
    }
    return (this.actionTime / cycleSeconds) % 1;
  }

  hitFraction() {
    const timing = HIT_TIMING[this.role];
    return this.ownClip && this.activeClip ? timing.clipHitAt : timing.hitAt;
  }

  // True once per cycle, when the cycle passes the hit fraction.
  consumeHit() {
    const phase = this.cyclePhase();
    const hitAt = this.hitFraction();
    const previous = this.previousPhase;
    this.previousPhase = phase;
    if (phase >= previous) return previous < hitAt && phase >= hitAt;
    return previous < hitAt || phase >= hitAt;
  }

  // Seconds of one work cycle, for effects that follow the motion (the verifier's sweep).
  cycleSeconds() {
    if (this.ownClip && this.activeClip) return this.activeClip.getClip().duration / Math.max(0.01, Math.abs(this.activeClip.timeScale));
    return HIT_TIMING[this.role].cycleSeconds;
  }

  // How far the current clip turns the body on average; the page turns the figure back by this much.
  yawOffset() {
    return this.ownClip ? (this.clipYaw[this.action] ?? 0) : 0;
  }

  // Light the figure from inside while it materialises in the summon light, or dissolves.
  setGlow(amount, color) {
    if (Math.abs(amount - this.glow) < 0.002) return;
    this.glow = amount;
    this.materials.forEach((material, index) => {
      if (!material.emissive) return;
      const base = this.baseEmissive[index];
      material.emissive.copy(base.color).lerp(color, Math.min(1, amount * 1.5));
      material.emissiveIntensity = base.intensity + amount * 1.6;
    });
  }

  setOpacity(value) {
    const opacity = value > 0.995 ? 1 : Math.max(0, value);
    if (opacity === this.opacity) return;
    const wasOpaque = this.opacity >= 1;
    this.opacity = opacity;
    for (const material of this.materials) {
      material.opacity = opacity;
      if (wasOpaque !== opacity >= 1) {
        material.transparent = opacity < 1;
        // A fading figure must not hide the light it stands in.
        material.depthWrite = opacity >= 1;
        material.needsUpdate = true;
      }
    }
  }

  // The primitive figure's tool scales in when the worker takes it.
  setToolShown(amount) {
    this.toolShown = amount;
    if (this.parts.tool) {
      this.parts.tool.visible = amount > 0.01;
      this.parts.tool.scale.setScalar(Math.max(0.001, amount));
    }
  }

  // A lime glow and a small light on the antenna ball: off, a steady soft glow while it inspects, a fast
  // blink when it finds something.
  makeAntennaGlow({ anchor, local, radius }) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: antennaGlowTexture(), color: ROLES.qa.accent, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.renderOrder = 5;
    const light = new THREE.PointLight(ROLES.qa.accent, 0, radius * 60, 2);
    this.figure.add(sprite, light);
    return { anchor, local, radius, sprite, light, mode: "off", level: 0, time: 0, point: new THREE.Vector3() };
  }

  setAntenna(mode) {
    if (this.antenna) this.antenna.mode = mode;
  }

  updateAntenna(deltaSeconds, reducedMotion) {
    const glow = this.antenna;
    if (!glow) return;
    glow.time += deltaSeconds;
    let target = 0;
    if (glow.mode === "steady") target = reducedMotion ? 0.85 : 0.72 + 0.28 * Math.sin(glow.time * ANTENNA.steadyPulse);
    else if (glow.mode === "blink") target = reducedMotion ? 1 : Math.sin(glow.time * ANTENNA.blinkRate) > 0 ? 1 : 0.12;
    glow.level = glow.mode === "blink" ? target : THREE.MathUtils.lerp(glow.level, target, 1 - Math.exp(-deltaSeconds * 6));
    const level = glow.level * this.opacity;
    glow.anchor.updateWorldMatrix(true, false);
    glow.point.copy(glow.local).applyMatrix4(glow.anchor.matrixWorld);
    this.figure.worldToLocal(glow.point);
    glow.sprite.position.copy(glow.point);
    glow.light.position.copy(glow.point);
    glow.sprite.visible = level > 0.02;
    glow.sprite.material.opacity = Math.min(1, level);
    glow.sprite.scale.setScalar(glow.radius * ANTENNA.glowRadii * (0.75 + 0.45 * level));
    glow.light.intensity = level * ANTENNA.light;
  }

  // The QA agent's clipboard hand, where the inputs it tries are thrown from.
  otherHandPosition(target) {
    if (this.otherHand) return this.otherHand.getWorldPosition(target);
    return this.figure.localToWorld(target.set(-0.25, this.height * 0.6, 0.3));
  }

  emitterPosition(target) {
    if (this.emitter) return this.emitter.getWorldPosition(target);
    return this.figure.localToWorld(target.set(0.25, this.height * 0.6, 0.3));
  }

  update(deltaSeconds, reducedMotion) {
    this.actionTime += deltaSeconds;
    if (this.mixer) this.mixer.update(reducedMotion ? 0 : deltaSeconds);
    this.updateAntenna(deltaSeconds, reducedMotion);
    this.resetPose();
    if (reducedMotion) {
      this.applyStillPose();
      return;
    }
    if (!this.ownClip) this.applyProcedural();
    this.applyLeapWeight();
  }

  // Squash and stretch on the whole body, on top of a clip too: a deep crouch before the jump, a
  // stretch at the push-off and a squash on landing give the leap its weight.
  applyLeapWeight() {
    const progress = Math.min(1, this.actionTime / Math.max(0.01, this.duration));
    let squash = 0;
    if (this.action === "crouch") squash = 0.16 * Math.sin(progress * Math.PI * 0.5);
    else if (this.action === "jump") squash = -0.12 * Math.max(0, 1 - progress * 2.5);
    else if (this.action === "land") squash = 0.22 * Math.sin(Math.min(1, progress * 1.6) * Math.PI);
    if (squash) this.body.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
  }

  resetPose() {
    const { body, parts } = this;
    body.position.set(0, 0, 0);
    body.rotation.set(0, 0, 0);
    body.scale.set(1, 1, 1);
    if (parts.legs) parts.legs.forEach((leg) => leg.rotation.set(0, 0, 0));
    if (parts.arms) parts.arms.forEach((arm) => arm.rotation.set(0, 0, 0));
    if (parts.head) parts.head.rotation.set(0, 0, 0);
    if (parts.tool) parts.tool.rotation.set(0, 0, 0);
  }

  applyStillPose() {
    const { parts } = this;
    if (!parts.arms) return;
    if (this.action === "work") parts.arms[0].rotation.x = this.role === "verifier" || this.role === "qa" ? -1.4 : -1.1;
    if (this.action === "summon") parts.arms.forEach((arm) => (arm.rotation.x = -2.6));
  }

  // Procedural stand-ins, used for any action the model has no clip for.
  applyProcedural() {
    const { body, parts, actionTime: time, height } = this;
    const unit = height / 1.6;
    const arms = parts.arms ?? [];
    const legs = parts.legs ?? [];
    const progress = Math.min(1, time / Math.max(0.01, this.duration));
    switch (this.action) {
      case "idle": {
        body.position.y = Math.sin(time * 2.2) * 0.012 * unit;
        body.scale.y = 1 + Math.sin(time * 2.2) * 0.012;
        arms.forEach((arm, index) => (arm.rotation.x = -0.12 + Math.sin(time * 2.2 + index) * 0.06));
        break;
      }
      case "run":
      case "walk": {
        const rate = this.action === "run" ? 2.8 : 1.7;
        const swing = Math.sin(time * rate * Math.PI * 2);
        const hop = Math.abs(Math.sin(time * rate * Math.PI * 2));
        const contact = (1 - hop) ** 3;
        const lift = this.action === "run" ? 0.13 : 0.04;
        body.position.y = hop * lift * unit;
        body.rotation.x = this.action === "run" ? 0.26 : 0.08;
        body.scale.set(1 + contact * 0.05, 1 - contact * 0.1, 1 + contact * 0.05);
        legs.forEach((leg, index) => (leg.rotation.x = swing * (this.action === "run" ? 0.9 : 0.5) * (index ? 1 : -1)));
        arms.forEach((arm, index) => (arm.rotation.x = swing * (this.action === "run" ? 0.8 : 0.4) * (index ? -1 : 1)));
        break;
      }
      case "crouch": {
        // Arms swing back and the body leans in, ready to push off.
        const coil = Math.sin(progress * Math.PI * 0.5);
        body.rotation.x = 0.22 * coil;
        arms.forEach((arm) => (arm.rotation.x = 0.9 * coil));
        break;
      }
      case "jump": {
        const arc = Math.sin(progress * Math.PI);
        body.rotation.x = 0.15 * arc;
        arms.forEach((arm) => (arm.rotation.x = -2.2 * arc));
        legs.forEach((leg) => (leg.rotation.x = -0.5 * arc));
        break;
      }
      case "land": {
        const squash = Math.sin(Math.min(1, progress * 1.6) * Math.PI);
        arms.forEach((arm) => (arm.rotation.x = -0.6 * squash));
        break;
      }
      case "summon": {
        const raise = Math.sin(Math.min(1, progress / SUMMON_PEAK) * Math.PI * 0.5) * (progress > SUMMON_PEAK ? 1 - (progress - SUMMON_PEAK) / (1 - SUMMON_PEAK) : 1);
        body.position.y = raise * 0.16 * unit;
        body.scale.y = 1 + raise * 0.04;
        arms.forEach((arm, index) => {
          arm.rotation.x = -2.9 * raise;
          arm.rotation.z = (index ? -0.35 : 0.35) * raise;
        });
        if (parts.head) parts.head.rotation.x = -0.25 * raise;
        break;
      }
      case "approve": {
        const nod = Math.sin(progress * Math.PI * 2);
        body.position.y = Math.max(0, Math.sin(progress * Math.PI * 2)) * 0.1 * unit;
        if (arms[1]) arms[1].rotation.x = -2.7 * Math.sin(progress * Math.PI);
        if (parts.head) parts.head.rotation.x = 0.3 * nod;
        else body.rotation.x = 0.12 * nod;
        break;
      }
      case "alert": {
        // Startled: a small hop back, head up, the magnifier raised at what it found.
        const jolt = Math.sin(Math.min(1, progress * 2.2) * Math.PI);
        const hold = progress < 0.45 ? 1 : 1 - (progress - 0.45) / 0.55;
        body.position.y = jolt * 0.07 * unit;
        body.position.z = -jolt * 0.06 * unit;
        body.rotation.x = -0.12 * jolt;
        if (arms[0]) arms[0].rotation.x = -2.2 * hold;
        if (arms[1]) arms[1].rotation.x = -0.9 * hold;
        if (parts.head) parts.head.rotation.x = -0.22 * jolt;
        break;
      }
      case "refuse": {
        const shake = Math.sin(progress * Math.PI * 6) * (1 - progress);
        if (parts.head) parts.head.rotation.y = 0.6 * shake;
        body.rotation.y = 0.25 * shake;
        break;
      }
      case "work":
        this.applyWorkPose();
        break;
      default:
        break;
    }
  }

  applyWorkPose() {
    const { body, parts, role } = this;
    const arms = parts.arms ?? [];
    const phase = this.cyclePhase();
    if (role === "qa") {
      // Leans in with the magnifier at the visor and sweeps slowly across the task, clipboard ready.
      const sweep = Math.sin(phase * Math.PI * 2);
      body.rotation.x = 0.16;
      body.rotation.y = sweep * 0.22;
      if (arms[0]) arms[0].rotation.x = -1.75 + Math.abs(sweep) * 0.12;
      if (arms[1]) arms[1].rotation.x = -0.7;
      if (parts.head) {
        parts.head.rotation.x = 0.18;
        parts.head.rotation.y = sweep * 0.25;
      }
      return;
    }
    if (role === "verifier") {
      // Holds the scanner up and follows the sweep with its body.
      const sweep = Math.sin(phase * Math.PI * 2);
      if (arms[0]) arms[0].rotation.x = -1.45 + sweep * 0.18;
      body.rotation.y = sweep * 0.1;
      if (parts.head) parts.head.rotation.x = 0.12 + sweep * 0.08;
      else body.rotation.x = 0.05 + sweep * 0.05;
      return;
    }
    if (role === "reworker") {
      // Crouched, short taps with a twist of the wrench on each one.
      const tap = Math.max(0, Math.sin(phase * Math.PI * 2));
      body.rotation.x = 0.32 + tap * 0.06;
      body.position.y = -tap * 0.015;
      if (arms[0]) arms[0].rotation.x = -1.25 + tap * 0.35;
      if (parts.tool) parts.tool.rotation.y = Math.sin(phase * Math.PI * 2) * 0.9;
      return;
    }
    // Implementer: wind up, a fast strike that lands at the hit fraction, then recover.
    const hitAt = HIT_TIMING.implementer.hitAt;
    const windEnd = hitAt - 0.12;
    let lean;
    let arm;
    let squash = 0;
    if (phase < windEnd) {
      const k = ease(phase / windEnd);
      lean = -0.22 * k;
      arm = -0.5 - 2.2 * k;
    } else if (phase < hitAt) {
      const k = ((phase - windEnd) / (hitAt - windEnd)) ** 2;
      lean = -0.22 + 0.56 * k;
      arm = -2.7 + 1.7 * k;
    } else {
      const k = ease(Math.min(1, (phase - hitAt) / (1 - hitAt)));
      lean = 0.34 * (1 - k);
      arm = -1.0 + 0.5 * k;
      squash = Math.max(0, 1 - (phase - hitAt) / 0.08);
    }
    body.rotation.x = lean;
    body.scale.set(1 + squash * 0.05, 1 - squash * 0.08, 1 + squash * 0.05);
    if (arms[0]) arms[0].rotation.x = arm;
    if (arms[1]) arms[1].rotation.x = arm * 0.6;
  }
}

// Frees what a figure owns beyond its materials: the mixer's cached actions and each cloned
// skeleton's bone texture. Geometry and textures of the model are shared and stay.
export function disposeFigure(figure) {
  const animator = figure.userData.animator;
  if (animator?.mixer) {
    animator.mixer.stopAllAction();
    animator.mixer.uncacheRoot(animator.mixer.getRoot());
  }
  figure.traverse((child) => {
    if (child.isSkinnedMesh) child.skeleton.dispose();
  });
}
