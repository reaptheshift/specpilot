// plan-view effects: sparks and motes (one capped point cloud), chips knocked off the rock (one
// capped instanced mesh), the summon light columns, verdict stamps, the scan rig and progress rings.
// Everything here is pooled or shares its geometry, so a busy run does not allocate per frame.

import * as THREE from "three";
import { fragmentGeometry } from "./task-shapes.js";

const MAX_PARTICLES = 900;
const MAX_CHIPS = 120;

function keep(geometry) {
  geometry.userData.keep = true;
  return geometry;
}

const columnGeometry = keep(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0));
const ringGeometry = keep(new THREE.RingGeometry(0.82, 1, 56));
const planeGeometry = keep(new THREE.PlaneGeometry(1, 1));

// ---------------------------------------------------------------- verdict marks (geometry, no glyphs)

function checkGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.3, 0.02);
  shape.lineTo(-0.18, 0.14);
  shape.lineTo(-0.06, 0.02);
  shape.lineTo(0.22, 0.3);
  shape.lineTo(0.34, 0.18);
  shape.lineTo(-0.06, -0.22);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  geometry.center();
  return keep(geometry);
}

function crossGeometry() {
  const shape = new THREE.Shape();
  const arm = 0.07;
  const reach = 0.26;
  const points = [
    [0, arm], [reach - arm, reach], [reach, reach - arm], [arm, 0], [reach, -reach + arm], [reach - arm, -reach],
    [0, -arm], [-reach + arm, -reach], [-reach, -reach + arm], [-arm, 0], [-reach, reach - arm], [-reach + arm, reach],
  ];
  points.forEach(([x, y], index) => (index ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  geometry.center();
  return keep(geometry);
}

const stampGeometry = { check: checkGeometry(), cross: crossGeometry() };
const stampDisc = keep(new THREE.CircleGeometry(0.42, 40));

// A stamp: the mark on a dark disc, so it reads on any background. Billboarded by the page.
export function createStamp(kind, color) {
  const group = new THREE.Group();
  const discMaterial = new THREE.MeshBasicMaterial({ color: "#0F1419", transparent: true, opacity: 0.85, depthWrite: false });
  const disc = new THREE.Mesh(stampDisc, discMaterial);
  disc.position.z = -0.04;
  const ringMaterial = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
  const ring = new THREE.Mesh(ringGeometry, ringMaterial);
  ring.scale.setScalar(0.42);
  ring.position.z = -0.03;
  const markMaterial = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7, roughness: 0.4, transparent: true });
  const mark = new THREE.Mesh(stampGeometry[kind], markMaterial);
  group.add(disc, ring, mark);
  group.userData.materials = [discMaterial, ringMaterial, markMaterial];
  group.userData.baseOpacity = [0.85, 0.9, 1];
  group.userData.kind = kind;
  return group;
}

export function setStampOpacity(stamp, opacity) {
  stamp.userData.materials.forEach((material, index) => (material.opacity = stamp.userData.baseOpacity[index] * opacity));
  stamp.visible = opacity > 0.01;
}

// ---------------------------------------------------------------- floor progress ring

const progressVertex = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const progressFragment = `
  varying vec2 vUv;
  uniform float uProgress; uniform vec3 uColor; uniform float uOpacity;
  void main() {
    vec2 p = vUv - 0.5;
    float radius = length(p) * 2.0;
    float ring = smoothstep(0.86, 0.88, radius) * (1.0 - smoothstep(0.97, 0.99, radius));
    float angle = fract(atan(p.x, p.y) / 6.2831853 + 1.0);
    float filled = step(angle, uProgress);
    float alpha = ring * mix(0.16, 0.9, filled) * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(uColor, alpha);
  }`;

export function createProgressRing(radius) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uProgress: { value: 0 }, uColor: { value: new THREE.Color("#F59E0B") }, uOpacity: { value: 1 } },
    vertexShader: progressVertex,
    fragmentShader: progressFragment,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(planeGeometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.setScalar(radius * 2);
  mesh.position.y = 0.015;
  mesh.visible = false;
  return mesh;
}

// ---------------------------------------------------------------- scan rig

// The verifier's sweep: a translucent plane over the task, its outline, a ruler with ticks that light
// as the plane passes, and the beam from the verifier's light to the plane.
export function createScanRig(color, size, height) {
  const group = new THREE.Group();
  const planeMaterial = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const plane = new THREE.Mesh(planeGeometry, planeMaterial);
  plane.rotation.x = -Math.PI / 2;
  plane.scale.set(size, size, 1);
  const outlineGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.5, -0.5, 0), new THREE.Vector3(0.5, -0.5, 0), new THREE.Vector3(0.5, 0.5, 0), new THREE.Vector3(-0.5, 0.5, 0),
  ]);
  const outline = new THREE.LineLoop(outlineGeometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.75 }));
  plane.add(outline);

  const ruler = new THREE.Group();
  ruler.position.set(size / 2 + 0.12, 0, size / 2);
  const rulerLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, height, 0)]), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.4 }));
  ruler.add(rulerLine);
  const ticks = [];
  for (let index = 0; index <= 4; index += 1) {
    const tickMaterial = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.3 });
    const tick = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(index % 2 ? 0.08 : 0.14, 0, 0)]), tickMaterial);
    tick.position.y = (index / 4) * height;
    ruler.add(tick);
    ticks.push(tick);
  }

  const beamGeometry = new THREE.BufferGeometry();
  beamGeometry.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
  const beam = new THREE.Mesh(beamGeometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.frustumCulled = false;

  group.add(plane, ruler);
  return { group, plane, planeMaterial, ticks, beam, height, size };
}

// ---------------------------------------------------------------- particles, chips, columns

const particleVertex = `
  attribute float size; attribute vec4 tint;
  uniform float uScale;
  varying vec4 vTint;
  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * uScale / max(0.1, -viewPosition.z);
    gl_Position = projectionMatrix * viewPosition;
    vTint = tint;
  }`;
const particleFragment = `
  varying vec4 vTint;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d);
    if (vTint.a * a < 0.005) discard;
    gl_FragColor = vec4(vTint.rgb, vTint.a * a);
  }`;

const columnVertex = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const columnFragment = `
  varying vec2 vUv;
  uniform vec3 uColor; uniform float uOpacity; uniform float uTime;
  void main() {
    float fade = pow(1.0 - vUv.y, 1.4);
    float stripes = 0.72 + 0.28 * sin(vUv.x * 50.2654 + uTime * 5.0 + vUv.y * 9.0);
    float alpha = fade * stripes * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }`;

export class Effects {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    this.time = 0;
    this.buildParticles();
    this.buildChips();
    this.columns = [];
  }

  buildParticles() {
    const geometry = new THREE.BufferGeometry();
    this.particlePositions = new Float32Array(MAX_PARTICLES * 3);
    this.particleTints = new Float32Array(MAX_PARTICLES * 4);
    this.particleSizes = new Float32Array(MAX_PARTICLES);
    geometry.setAttribute("position", new THREE.BufferAttribute(this.particlePositions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("tint", new THREE.BufferAttribute(this.particleTints, 4).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("size", new THREE.BufferAttribute(this.particleSizes, 1).setUsage(THREE.DynamicDrawUsage));
    this.particleMaterial = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 500 } },
      vertexShader: particleVertex,
      fragmentShader: particleFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geometry, this.particleMaterial);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.root.add(this.points);
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({ alive: false, position: new THREE.Vector3(), velocity: new THREE.Vector3(), color: new THREE.Color(), age: 0, life: 1, size: 0.1, alpha: 1, gravity: 0, drag: 0, swirl: 0 }));
    this.nextParticle = 0;
  }

  buildChips() {
    this.chipMaterial = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
    this.chipMesh = new THREE.InstancedMesh(fragmentGeometry, this.chipMaterial, MAX_CHIPS);
    this.chipMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.chipMesh.frustumCulled = false;
    this.chips = Array.from({ length: MAX_CHIPS }, () => ({ alive: false, position: new THREE.Vector3(), velocity: new THREE.Vector3(), rotation: new THREE.Euler(), spin: new THREE.Vector3(), scale: new THREE.Vector3(), age: 0, life: 1.4, bounced: false }));
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let index = 0; index < MAX_CHIPS; index += 1) {
      this.chipMesh.setMatrixAt(index, zero);
      this.chipMesh.setColorAt(index, new THREE.Color("#475569"));
    }
    this.nextChip = 0;
    this.root.add(this.chipMesh);
  }

  // Points are sized in world units; this keeps them right when the canvas or camera changes.
  setViewport(heightPixels, camera) {
    this.particleMaterial.uniforms.uScale.value = (heightPixels / 2) * camera.projectionMatrix.elements[5];
  }

  emit({ position, count = 1, color = "#FFFFFF", speed = 1, spread = 1, direction = null, up = 0, life = [0.4, 0.8], size = [0.05, 0.1], gravity = 0, drag = 0, alpha = 1, radius = 0, swirl = 0 }) {
    const tint = new THREE.Color(color);
    for (let index = 0; index < count; index += 1) {
      const particle = this.particles[this.nextParticle];
      this.nextParticle = (this.nextParticle + 1) % MAX_PARTICLES;
      particle.alive = true;
      particle.position.copy(position);
      if (radius) {
        const angle = Math.random() * Math.PI * 2;
        const distance = Math.sqrt(Math.random()) * radius;
        particle.position.x += Math.cos(angle) * distance;
        particle.position.z += Math.sin(angle) * distance;
      }
      const random = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).multiplyScalar(spread);
      particle.velocity.copy(direction ?? new THREE.Vector3()).add(random).normalize().multiplyScalar(speed * (0.5 + Math.random() * 0.7));
      particle.velocity.y += up;
      particle.color.copy(tint);
      particle.age = 0;
      particle.life = life[0] + Math.random() * (life[1] - life[0]);
      particle.size = size[0] + Math.random() * (size[1] - size[0]);
      particle.alpha = alpha;
      particle.gravity = gravity;
      particle.drag = drag;
      particle.swirl = swirl;
    }
  }

  // A chip knocked off the rock: flies, falls, bounces once and shrinks away.
  chip({ position, velocity, quaternion, scale, color }) {
    const index = this.nextChip;
    this.nextChip = (this.nextChip + 1) % MAX_CHIPS;
    const chip = this.chips[index];
    chip.alive = true;
    chip.position.copy(position);
    chip.velocity.copy(velocity);
    chip.rotation.setFromQuaternion(quaternion ?? new THREE.Quaternion());
    chip.spin.set(Math.random() * 10 - 5, Math.random() * 10 - 5, Math.random() * 10 - 5);
    chip.scale.copy(scale).multiplyScalar(0.7);
    chip.age = 0;
    chip.life = 1.2 + Math.random() * 0.5;
    chip.bounced = false;
    this.chipMesh.setColorAt(index, new THREE.Color(color));
    this.chipMesh.instanceColor.needsUpdate = true;
  }

  // The summon light: a column of light that rises from the platform, with motes climbing in it.
  column({ anchor, offset, color = "#F4D58D", radius = 0.42, height = 3.2, duration = 1.3, motes = 46 }) {
    const material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 }, uTime: { value: 0 } },
      vertexShader: columnVertex,
      fragmentShader: columnFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(columnGeometry, material);
    mesh.renderOrder = 4;
    const flashMaterial = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const flash = new THREE.Mesh(ringGeometry, flashMaterial);
    flash.rotation.x = -Math.PI / 2;
    this.root.add(mesh, flash);
    const column = { mesh, material, flash, flashMaterial, anchor, offset: offset.clone(), color, radius, height, duration, age: 0, moteRate: motes / (duration * 0.75), moteBudget: 0 };
    this.columns.push(column);
    return column;
  }

  update(deltaSeconds) {
    this.time += deltaSeconds;
    this.updateColumns(deltaSeconds);
    this.updateParticles(deltaSeconds);
    this.updateChips(deltaSeconds);
  }

  updateColumns(deltaSeconds) {
    const position = new THREE.Vector3();
    for (const column of [...this.columns]) {
      column.age += deltaSeconds;
      const progress = column.age / column.duration;
      if (progress >= 1) {
        this.root.remove(column.mesh, column.flash);
        column.material.dispose();
        column.flashMaterial.dispose();
        this.columns.splice(this.columns.indexOf(column), 1);
        continue;
      }
      position.copy(column.anchor()).add(column.offset);
      const grow = 1 - (1 - Math.min(1, progress / 0.3)) ** 3;
      column.mesh.position.copy(position);
      column.mesh.scale.set(column.radius * (1 + 0.15 * Math.sin(progress * Math.PI)), column.height * grow, column.radius * (1 + 0.15 * Math.sin(progress * Math.PI)));
      column.material.uniforms.uOpacity.value = 0.5 * Math.min(1, progress / 0.15) * (progress > 0.65 ? (1 - progress) / 0.35 : 1);
      column.material.uniforms.uTime.value = this.time;
      const flashProgress = Math.min(1, progress / 0.55);
      column.flash.position.set(position.x, position.y + 0.02, position.z);
      column.flash.scale.setScalar(column.radius * (0.6 + flashProgress * 2.2));
      column.flashMaterial.opacity = 0.7 * (1 - flashProgress);
      if (progress < 0.75) {
        column.moteBudget += column.moteRate * deltaSeconds;
        const count = Math.floor(column.moteBudget);
        column.moteBudget -= count;
        if (count) {
          this.emit({ position, count, color: column.color, radius: column.radius * 0.9, direction: new THREE.Vector3(0, 1, 0), spread: 0.15, speed: 1.6, up: 0.6, life: [0.7, 1.3], size: [0.04, 0.09], drag: 0.6, alpha: 0.9, swirl: 1.5 });
        }
      }
    }
  }

  updateParticles(deltaSeconds) {
    let highest = 0;
    for (let index = 0; index < MAX_PARTICLES; index += 1) {
      const particle = this.particles[index];
      const base = index * 3;
      if (!particle.alive) {
        this.particleTints[index * 4 + 3] = 0;
        this.particleSizes[index] = 0;
        continue;
      }
      particle.age += deltaSeconds;
      if (particle.age >= particle.life) {
        particle.alive = false;
        this.particleTints[index * 4 + 3] = 0;
        this.particleSizes[index] = 0;
        continue;
      }
      highest = index + 1;
      particle.velocity.y += particle.gravity * deltaSeconds;
      if (particle.drag) particle.velocity.multiplyScalar(Math.max(0, 1 - particle.drag * deltaSeconds));
      if (particle.swirl) {
        const { x, z } = particle.velocity;
        const angle = particle.swirl * deltaSeconds;
        particle.velocity.x = x * Math.cos(angle) - z * Math.sin(angle);
        particle.velocity.z = x * Math.sin(angle) + z * Math.cos(angle);
      }
      particle.position.addScaledVector(particle.velocity, deltaSeconds);
      if (particle.position.y < 0.01 && particle.gravity < 0) {
        particle.position.y = 0.01;
        particle.velocity.y *= -0.3;
        particle.velocity.x *= 0.6;
        particle.velocity.z *= 0.6;
      }
      const lifeLeft = 1 - particle.age / particle.life;
      this.particlePositions[base] = particle.position.x;
      this.particlePositions[base + 1] = particle.position.y;
      this.particlePositions[base + 2] = particle.position.z;
      this.particleTints[index * 4] = particle.color.r;
      this.particleTints[index * 4 + 1] = particle.color.g;
      this.particleTints[index * 4 + 2] = particle.color.b;
      this.particleTints[index * 4 + 3] = particle.alpha * Math.min(1, lifeLeft * 2.5) * Math.min(1, particle.age * 20);
      this.particleSizes[index] = particle.size * (0.6 + 0.4 * lifeLeft);
    }
    const { attributes } = this.points.geometry;
    attributes.position.needsUpdate = true;
    attributes.tint.needsUpdate = true;
    attributes.size.needsUpdate = true;
    this.points.geometry.setDrawRange(0, Math.max(highest, this.nextParticle));
  }

  updateChips(deltaSeconds) {
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    let changed = false;
    for (let index = 0; index < MAX_CHIPS; index += 1) {
      const chip = this.chips[index];
      if (!chip.alive) continue;
      changed = true;
      chip.age += deltaSeconds;
      if (chip.age >= chip.life) {
        chip.alive = false;
        this.chipMesh.setMatrixAt(index, matrix.makeScale(0, 0, 0));
        continue;
      }
      chip.velocity.y -= 9.5 * deltaSeconds;
      chip.position.addScaledVector(chip.velocity, deltaSeconds);
      const floor = chip.scale.y * 0.6;
      if (chip.position.y < floor) {
        chip.position.y = floor;
        chip.velocity.y = chip.bounced ? 0 : Math.abs(chip.velocity.y) * 0.32;
        chip.velocity.x *= 0.55;
        chip.velocity.z *= 0.55;
        chip.spin.multiplyScalar(0.5);
        chip.bounced = true;
      }
      chip.rotation.x += chip.spin.x * deltaSeconds;
      chip.rotation.y += chip.spin.y * deltaSeconds;
      chip.rotation.z += chip.spin.z * deltaSeconds;
      const fade = Math.min(1, (1 - chip.age / chip.life) / 0.4);
      scale.copy(chip.scale).multiplyScalar(fade);
      this.chipMesh.setMatrixAt(index, matrix.compose(chip.position, quaternion.setFromEuler(chip.rotation), scale));
    }
    if (changed) this.chipMesh.instanceMatrix.needsUpdate = true;
  }

  clear() {
    for (const particle of this.particles) particle.alive = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this.chips.forEach((chip, index) => {
      chip.alive = false;
      this.chipMesh.setMatrixAt(index, zero);
    });
    this.chipMesh.instanceMatrix.needsUpdate = true;
    for (const column of this.columns) {
      this.root.remove(column.mesh, column.flash);
      column.material.dispose();
      column.flashMaterial.dispose();
    }
    this.columns = [];
  }
}

// A soft radial glow, drawn once into a small canvas.
export function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.35, "rgba(255,255,255,0.35)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
