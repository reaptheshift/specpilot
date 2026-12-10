// plan-view task shapes: each task is a finished piece hidden in rough rock. Building knocks the rock
// off; the piece's look follows the task's status. The same task ID always gives the same shape.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const SHAPE = { width: 1.0, height: 0.92, fragments: 16 };

// ---------------------------------------------------------------- seeded randomness

export function hashString(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createRandom(seed) {
  let stateValue = seed >>> 0;
  return function nextRandom() {
    stateValue = (stateValue + 0x6d2b79f5) >>> 0;
    let mixed = stateValue;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function between(random, low, high) {
  return low + random() * (high - low);
}

function pick(random, options) {
  return options[Math.floor(random() * options.length) % options.length];
}

// ---------------------------------------------------------------- geometry helpers

function place(geometry, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  geometry.applyMatrix4(matrix);
  return geometry;
}

function transformAll(geometries, transform) {
  for (const geometry of geometries) place(geometry, transform);
  return geometries;
}

function mergeParts(parts) {
  const prepared = parts.map((geometry) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    for (const name of Object.keys(flat.attributes)) if (name !== "position" && name !== "normal") flat.deleteAttribute(name);
    flat.clearGroups();
    return flat;
  });
  const merged = mergeGeometries(prepared, false);
  prepared.forEach((geometry) => geometry.dispose());
  return merged;
}

// Scales the piece into the task's footprint and stands it on the floor.
function normalize(geometry, heightShare = 1) {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = Math.min(SHAPE.width / Math.max(size.x, size.z, 0.01), (SHAPE.height * heightShare) / Math.max(size.y, 0.01));
  geometry.translate(-center.x, -box.min.y, -center.z);
  geometry.scale(scale, scale, scale);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

// ---------------------------------------------------------------- the family of pieces

// schema: stacked discs, read as a database.
function buildDiscStack(random) {
  const count = 3 + Math.floor(random() * 2);
  const discHeight = between(random, 0.15, 0.2);
  const gap = between(random, 0.05, 0.075);
  const taper = between(random, 0, 0.05);
  const parts = [];
  const total = count * discHeight + (count - 1) * gap;
  parts.push(place(new THREE.CylinderGeometry(0.4, 0.4, total, 40), { y: total / 2 }));
  for (let index = 0; index < count; index += 1) {
    const radius = 0.5 - taper * index;
    const y = index * (discHeight + gap) + discHeight / 2;
    parts.push(place(new THREE.CylinderGeometry(radius, radius, discHeight, 48), { y }));
    parts.push(place(new THREE.TorusGeometry(radius, 0.016, 6, 48), { y: y + discHeight * 0.18, rx: Math.PI / 2 }));
  }
  return { parts, smooth: true, heightShare: between(random, 0.85, 1) };
}

// ui: a framed screen on a stand, or a tablet propped up; content blocks stand out from the glass.
function buildScreen(random) {
  const width = between(random, 0.95, 1.1);
  const height = between(random, 0.6, 0.74);
  const border = 0.065;
  const depth = 0.08;
  const outline = new THREE.Shape();
  outline.moveTo(-width / 2, 0);
  outline.lineTo(width / 2, 0);
  outline.lineTo(width / 2, height);
  outline.lineTo(-width / 2, height);
  outline.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-width / 2 + border, border);
  hole.lineTo(-width / 2 + border, height - border);
  hole.lineTo(width / 2 - border, height - border);
  hole.lineTo(width / 2 - border, border);
  hole.closePath();
  outline.holes.push(hole);
  const panel = [new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 4 })];
  panel.push(place(new THREE.BoxGeometry(width - border * 2 + 0.01, height - border * 2 + 0.01, 0.03), { y: height / 2, z: 0.02 }));

  // Content: a header bar, then a seeded grid of cards.
  const innerWidth = width - border * 2 - 0.08;
  const top = height - border - 0.06;
  panel.push(place(new THREE.BoxGeometry(innerWidth, 0.05, 0.03), { y: top, z: 0.045 }));
  const columns = 2 + Math.floor(random() * 2);
  const rows = 1 + Math.floor(random() * 2);
  const cellWidth = innerWidth / columns;
  const cellHeight = (top - border - 0.08) / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      if (random() < 0.18) continue;
      const blockHeight = cellHeight * between(random, 0.55, 0.82);
      panel.push(place(new THREE.BoxGeometry(cellWidth * 0.8, blockHeight, 0.025), { x: -innerWidth / 2 + cellWidth * (column + 0.5), y: top - 0.07 - cellHeight * (row + 0.5), z: 0.045 }));
    }
  }

  const tablet = random() < 0.45;
  const parts = [];
  if (tablet) {
    transformAll(panel, { y: 0.03, z: 0.12, rx: -0.5 });
    parts.push(...panel);
    parts.push(place(new THREE.BoxGeometry(width * 0.7, 0.05, 0.16), { y: 0.025, z: 0.2 }));
    parts.push(place(new THREE.BoxGeometry(0.06, height * 0.62, 0.05), { y: height * 0.27, z: -0.12, rx: 0.42 }));
  } else {
    const lift = between(random, 0.2, 0.28);
    transformAll(panel, { y: lift, z: -0.04, rx: -0.16 });
    parts.push(...panel);
    parts.push(place(new THREE.BoxGeometry(0.09, lift + 0.04, 0.06), { y: (lift + 0.04) / 2, z: -0.02 }));
    parts.push(place(new THREE.BoxGeometry(0.46, 0.045, 0.3), { y: 0.0225, z: 0.02 }));
  }
  return { parts, smooth: false, heightShare: 0.95 };
}

// research: a lens in a ring on a stem.
function buildLens(random) {
  const radius = 0.36;
  const stem = between(random, 0.16, 0.26);
  const centerY = 0.06 + stem + radius;
  const parts = [
    place(new THREE.CylinderGeometry(0.26, 0.31, 0.06, 40), { y: 0.03 }),
    place(new THREE.CylinderGeometry(0.035, 0.05, stem + 0.02, 12), { y: 0.06 + stem / 2 }),
    place(new THREE.TorusGeometry(radius, 0.045, 12, 56), { y: centerY }),
    place(new THREE.SphereGeometry(radius * 0.97, 36, 18), { y: centerY, sz: 0.26 }),
  ];
  transformAll(parts, { ry: between(random, -0.5, 0.5) });
  return { parts, smooth: true, heightShare: 1 };
}

// research: a prism with its triangle facing the viewer.
function buildPrism(random) {
  const apex = between(random, -0.12, 0.12);
  const triangle = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(apex, between(random, 0.75, 0.9))]);
  const prism = new THREE.ExtrudeGeometry(triangle, { depth: between(random, 0.5, 0.7), bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  return { parts: [place(prism, { ry: between(random, -0.6, -0.3) })], smooth: false, heightShare: 0.95 };
}

function buildGem(random) {
  const sides = pick(random, [6, 8, 10]);
  const pavilion = between(random, 0.42, 0.56);
  const crown = between(random, 0.16, 0.24);
  const table = between(random, 0.24, 0.32);
  const parts = [
    place(new THREE.CylinderGeometry(0.16, 0.22, 0.08, sides), { y: 0.04 }),
    place(new THREE.ConeGeometry(0.5, pavilion, sides), { y: 0.05 + pavilion / 2, rx: Math.PI }),
    place(new THREE.CylinderGeometry(table, 0.5, crown, sides), { y: 0.05 + pavilion + crown / 2 }),
  ];
  return { parts, smooth: false, heightShare: 1 };
}

function gearShape(teeth, outer, root, hole) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let index = 0; index < teeth; index += 1) {
    const angle = index * step;
    const points = [
      [root, angle],
      [outer, angle + step * 0.2],
      [outer, angle + step * 0.5],
      [root, angle + step * 0.7],
    ];
    points.forEach(([radius, pointAngle], pointIndex) => {
      const x = Math.cos(pointAngle) * radius;
      const y = Math.sin(pointAngle) * radius;
      if (index === 0 && pointIndex === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  const holePath = new THREE.Path();
  holePath.absarc(0, 0, hole, 0, Math.PI * 2, true);
  shape.holes.push(holePath);
  return shape;
}

function buildGear(random) {
  const teeth = 8 + Math.floor(random() * 5);
  const parts = [];
  const big = new THREE.ExtrudeGeometry(gearShape(teeth, 0.5, 0.4, 0.13), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 1, curveSegments: 12 });
  parts.push(place(big, { y: 0.56, z: -0.08, rz: random() * Math.PI }));
  parts.push(place(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 16), { y: 0.56, rx: Math.PI / 2 }));
  if (random() < 0.55) {
    const small = new THREE.ExtrudeGeometry(gearShape(7, 0.27, 0.2, 0.07), { depth: 0.14, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.012, bevelSegments: 1, curveSegments: 10 });
    parts.push(place(small, { x: 0.64, y: 0.33, z: -0.07, rz: random() * Math.PI }));
    parts.push(place(new THREE.BoxGeometry(0.7, 0.07, 0.34), { x: 0.3, y: 0.035 }));
  } else {
    parts.push(place(new THREE.BoxGeometry(0.5, 0.07, 0.34), { y: 0.035 }));
  }
  parts.push(place(new THREE.BoxGeometry(0.12, 0.08, 0.2), { y: 0.1 }));
  return { parts, smooth: false, heightShare: 1 };
}

function buildArch(random) {
  const width = between(random, 0.85, 1.0);
  const height = between(random, 0.78, 0.95);
  const opening = width * between(random, 0.22, 0.3);
  const legHeight = height * between(random, 0.25, 0.4);
  const outline = new THREE.Shape();
  outline.moveTo(-width / 2, 0);
  outline.lineTo(-opening, 0);
  outline.lineTo(-opening, legHeight);
  outline.absarc(0, legHeight, opening, Math.PI, 0, true);
  outline.lineTo(opening, 0);
  outline.lineTo(width / 2, 0);
  outline.lineTo(width / 2, height);
  outline.lineTo(-width / 2, height);
  outline.closePath();
  const depth = between(random, 0.24, 0.34);
  const arch = new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1, curveSegments: 20 });
  const parts = [place(arch, { z: -depth / 2 })];
  parts.push(place(new THREE.BoxGeometry(0.13, 0.17, depth + 0.07), { y: legHeight + opening + 0.06 }));
  parts.push(place(new THREE.BoxGeometry(width + 0.08, 0.06, depth + 0.08), { y: height + 0.03 }));
  return { parts, smooth: false, heightShare: 1 };
}

function buildPyramid(random) {
  if (random() < 0.35) {
    return { parts: [place(new THREE.ConeGeometry(0.62, 0.9, 4), { y: 0.45, ry: Math.PI / 4 })], smooth: false, heightShare: 0.9 };
  }
  const steps = 3 + Math.floor(random() * 3);
  const stepHeight = between(random, 0.14, 0.19);
  const parts = [];
  for (let index = 0; index < steps; index += 1) {
    const size = 1 - (index / steps) * 0.68;
    parts.push(place(new THREE.BoxGeometry(size, stepHeight, size), { y: index * stepHeight + stepHeight / 2 }));
  }
  parts.push(place(new THREE.BoxGeometry(0.16, stepHeight * 0.9, 0.16), { y: steps * stepHeight + stepHeight * 0.45 }));
  return { parts, smooth: false, heightShare: 0.9 };
}

function buildKnot(random) {
  const [p, q] = pick(random, [[2, 3], [3, 2], [2, 5], [3, 4], [3, 5]]);
  const knot = new THREE.TorusKnotGeometry(0.3, between(random, 0.07, 0.095), 160, 12, p, q);
  knot.computeBoundingBox();
  const lift = 0.07 - knot.boundingBox.min.y;
  return {
    parts: [place(knot, { y: lift, ry: between(random, -0.4, 0.4) }), place(new THREE.CylinderGeometry(0.3, 0.34, 0.07, 40), { y: 0.035 })],
    smooth: true,
    heightShare: 1,
  };
}

function buildCrystals(random) {
  const count = 3 + Math.floor(random() * 3);
  const parts = [place(new THREE.DodecahedronGeometry(0.32, 0), { y: 0.06, sx: 1.4, sy: 0.4, sz: 1.1 })];
  for (let index = 0; index < count; index += 1) {
    const main = index === 0;
    const radius = main ? 0.12 : between(random, 0.06, 0.1);
    const length = main ? 0.7 : between(random, 0.3, 0.55);
    const crystal = [
      place(new THREE.CylinderGeometry(radius, radius, length, 6), { y: length / 2 }),
      place(new THREE.ConeGeometry(radius, radius * 1.8, 6), { y: length + radius * 0.9 }),
    ];
    const angle = (index / count) * Math.PI * 2 + random();
    const tilt = main ? between(random, -0.08, 0.08) : between(random, 0.25, 0.6);
    transformAll(crystal, { rz: Math.cos(angle) * tilt, rx: Math.sin(angle) * tilt });
    transformAll(crystal, { x: main ? 0 : Math.cos(angle) * 0.12, y: 0.05, z: main ? 0 : Math.sin(angle) * 0.1 });
    parts.push(...crystal);
  }
  return { parts, smooth: false, heightShare: 1 };
}

function buildTwist(random) {
  const layers = 6 + Math.floor(random() * 4);
  const twist = between(random, 0.12, 0.22) * (random() < 0.5 ? -1 : 1);
  const layerHeight = 0.9 / layers;
  const parts = [];
  for (let index = 0; index < layers; index += 1) {
    const size = 0.62 - (index / layers) * between(random, 0.15, 0.28);
    parts.push(place(new THREE.BoxGeometry(size, layerHeight * 0.92, size), { y: index * layerHeight + layerHeight / 2, ry: index * twist }));
  }
  return { parts, smooth: false, heightShare: 1 };
}

const BUILDERS_BY_KIND = {
  schema: [buildDiscStack],
  ui: [buildScreen],
  research: [buildLens, buildPrism],
  piece: [buildGem, buildGear, buildArch, buildPyramid, buildKnot, buildCrystals, buildTwist],
};

// ---------------------------------------------------------------- the shader patch

// Adds two glows on the piece's surface, in its own space: a jagged seam (the flaw a failed check
// leaves) and a band where the verifier's scan plane or a polish glint crosses it.
function patchPieceMaterial(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPiecePosition;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPiecePosition = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vPiecePosition;\nuniform float uSeam;\nuniform vec4 uSeamPlane;\nuniform vec3 uSeamColor;\nuniform float uBand;\nuniform float uBandY;\nuniform vec3 uBandColor;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float seamDistance = dot(vPiecePosition, uSeamPlane.xyz) - uSeamPlane.w
          + 0.035 * sin(dot(vPiecePosition, vec3(19.0, 11.0, 7.0)))
          + 0.02 * sin(dot(vPiecePosition, vec3(-37.0, 29.0, 13.0)));
        float seam = (1.0 - smoothstep(0.01, 0.032, abs(seamDistance))) * uSeam;
        float crack = (1.0 - smoothstep(0.03, 0.075, abs(seamDistance))) * uSeam;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), crack * 0.75);
        totalEmissiveRadiance += uSeamColor * seam * 3.0;
        float band = (1.0 - smoothstep(0.0, 0.028, abs(vPiecePosition.y - uBandY))) * uBand;
        totalEmissiveRadiance += uBandColor * band * 1.8;`,
      );
  };
  material.customProgramCacheKey = () => "plan-view-piece";
}

// ---------------------------------------------------------------- one task's shape

const fragmentGeometry = new THREE.IcosahedronGeometry(1, 0);
fragmentGeometry.userData.keep = true;
export { fragmentGeometry };

// Rough rock: seeded faceted fragments on a shell around the piece, ordered so the first ones the
// hammer knocks off are near the top and the front.
function buildFragments(random, bounds) {
  const halfX = Math.max(0.3, (bounds.max.x - bounds.min.x) / 2);
  const halfY = Math.max(0.25, bounds.max.y / 2);
  const halfZ = Math.max(0.3, (bounds.max.z - bounds.min.z) / 2);
  const fragments = [];
  const count = SHAPE.fragments;
  for (let index = 0; index < count; index += 1) {
    const height = 1 - ((index + 0.5) / count) * 1.6;
    const ring = Math.sqrt(Math.max(0, 1 - height * height));
    const angle = index * 2.39996 + random() * 0.5;
    const position = new THREE.Vector3(Math.cos(angle) * ring * halfX * 0.92, halfY + height * halfY * 0.92, Math.sin(angle) * ring * halfZ * 0.92);
    position.y = Math.max(0.12, position.y);
    const size = between(random, 0.26, 0.36) * (0.75 + (halfX + halfZ) * 0.45);
    fragments.push({
      position,
      quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 6.28, random() * 6.28, random() * 6.28)),
      scale: new THREE.Vector3(size * between(random, 0.8, 1.2), size * between(random, 0.7, 1.05), size * between(random, 0.8, 1.2)),
      order: position.y / (halfY * 2) * 0.6 + (position.z / halfZ) * 0.25 + random() * 0.55,
    });
  }
  fragments.sort((a, b) => b.order - a.order);
  return fragments;
}

export function buildTaskShape(task) {
  const random = createRandom(hashString(task.id));
  const kind = BUILDERS_BY_KIND[task.kind] ? task.kind : task.schemaChange ? "schema" : "piece";
  const builder = pick(random, BUILDERS_BY_KIND[kind]);
  const { parts, smooth, heightShare } = builder(random);
  const geometry = normalize(mergeParts(parts), heightShare);
  const bounds = geometry.boundingBox.clone();

  const seamNormal = new THREE.Vector3(between(random, 0.5, 1.1) * (random() < 0.5 ? -1 : 1), 1, between(random, -0.3, 0.3)).normalize();
  const seamPoint = new THREE.Vector3(0, bounds.max.y * between(random, 0.4, 0.62), 0);
  const uniforms = {
    uSeam: { value: 0 },
    uSeamPlane: { value: new THREE.Vector4(seamNormal.x, seamNormal.y, seamNormal.z, seamNormal.dot(seamPoint)) },
    uSeamColor: { value: new THREE.Color("#FFD0C4") },
    uBand: { value: 0 },
    uBandY: { value: -1 },
    uBandColor: { value: new THREE.Color("#CCFBF1") },
  };
  const pieceMaterial = new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.8, metalness: 0.05, flatShading: !smooth });
  patchPieceMaterial(pieceMaterial, uniforms);
  const piece = new THREE.Mesh(geometry, pieceMaterial);

  const fragments = buildFragments(random, bounds);
  const rockMaterial = new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.95, metalness: 0, flatShading: true });
  const rock = new THREE.InstancedMesh(fragmentGeometry, rockMaterial, fragments.length);
  const matrix = new THREE.Matrix4();
  // Instance i holds the fragment removed last-but-i, so lowering `count` removes them in order.
  fragments.forEach((fragment, index) => {
    rock.setMatrixAt(fragments.length - 1 - index, matrix.compose(fragment.position, fragment.quaternion, fragment.scale));
  });
  rock.instanceMatrix.needsUpdate = true;
  rock.computeBoundingSphere();

  const group = new THREE.Group();
  group.add(piece, rock);
  return {
    kind,
    shapeName: builder.name.replace(/^build/, "").toLowerCase(),
    group,
    piece,
    pieceMaterial,
    rock,
    rockMaterial,
    fragments,
    visibleFragments: fragments.length,
    uniforms,
    height: bounds.max.y,
    radius: Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z) / 2,
    clamp: null,
  };
}

// The fragment that goes next, in the shape's own space.
export function nextFragment(shape) {
  const index = shape.fragments.length - shape.visibleFragments;
  return shape.fragments[index] ?? null;
}

export function setVisibleFragments(shape, count) {
  shape.visibleFragments = THREE.MathUtils.clamp(Math.round(count), 0, shape.fragments.length);
  shape.rock.count = shape.visibleFragments;
  shape.rock.visible = shape.visibleFragments > 0;
}

// ---------------------------------------------------------------- status looks

const slate = new THREE.Color("#1E293B");

// A red brace across a blocked task.
function ensureClamp(shape, color) {
  if (shape.clamp) return shape.clamp;
  const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.6 });
  const clamp = new THREE.Group();
  const length = shape.radius * 2 + 0.5;
  for (const angle of [0.62, -0.62]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(length, 0.07, 0.07), material);
    bar.rotation.z = angle;
    bar.position.set(0, shape.height * 0.5, shape.radius + 0.22);
    clamp.add(bar);
  }
  shape.group.add(clamp);
  shape.clamp = clamp;
  return clamp;
}

// Colours stay the status colours; finish says how far along the piece is.
export function styleShape(shape, status, color, environment) {
  const statusColor = new THREE.Color(color);
  const material = shape.pieceMaterial;
  const polished = status === "QA" || status === "DONE";
  const look = {
    TODO: { roughness: 0.9, metalness: 0, rock: new THREE.Color(color) },
    BUILDING: { roughness: 0.62, metalness: 0.05, rock: statusColor.clone().lerp(slate, 0.5) },
    REVIEW: { roughness: 0.92, metalness: 0, rock: statusColor.clone().lerp(slate, 0.5) },
    REWORK: { roughness: 0.78, metalness: 0, rock: statusColor.clone().lerp(slate, 0.5) },
    QA: { roughness: 0.3, metalness: 0.35, rock: statusColor.clone().lerp(slate, 0.5) },
    DONE: { roughness: 0.3, metalness: 0.35, rock: statusColor.clone().lerp(slate, 0.5) },
    BLOCKED: { roughness: 0.9, metalness: 0, rock: statusColor.clone().lerp(slate, 0.35) },
  }[status];
  material.color.copy(statusColor);
  material.emissive.copy(statusColor);
  material.roughness = look.roughness;
  material.metalness = look.metalness;
  const wantedEnvironment = polished ? environment : null;
  if (material.envMap !== wantedEnvironment) {
    material.envMap = wantedEnvironment;
    material.envMapIntensity = 0.55;
    material.needsUpdate = true;
  }
  shape.rockMaterial.color.copy(look.rock);
  shape.rockMaterial.emissive.copy(look.rock);
  shape.rockMaterial.emissiveIntensity = 0.06;
  if (status === "BLOCKED") ensureClamp(shape, color).visible = true;
  else if (shape.clamp) shape.clamp.visible = false;
}
