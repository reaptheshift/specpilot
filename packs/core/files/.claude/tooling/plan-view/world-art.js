// Loxper world: pure painting. Every painter draws on a Surface ({ w, h, px, rect }), so the same code paints the
// canvas in the browser and a PNG in Node. Nothing here touches the DOM except canvasSurface(), which wraps a 2D context.

import { ROBOTS, PLAYER } from "./world-sprites.js";

export const OUTLINE = "#16121f";
export const INK = "#f6e6c8";

// The 3D page's status colours (app.js STATUS), and its order.
export const STATUS_COLOR = {
  TODO: "#475569",
  BUILDING: "#F59E0B",
  REVIEW: "#2DD4BF",
  REWORK: "#F87171",
  QA: "#A78BFA",
  DONE: "#4ADE80",
  BLOCKED: "#EF4444",
};
export const STATUS_LABEL = {
  TODO: "To do",
  BUILDING: "Being built",
  REVIEW: "In review",
  REWORK: "Rework",
  QA: "QA, waiting for you",
  DONE: "Done",
  BLOCKED: "Blocked",
};
export const STATUS_ORDER = ["TODO", "BUILDING", "REVIEW", "REWORK", "QA", "DONE", "BLOCKED"];

// The robots' colours (the README picture, src/ui.ts).
export const ROBOT_COLOR = { mira: "#d9a13a", bram: "#ff9a1a", toma: "#1f8f80", nixie: "#8b55c9", mendel: "#e2443f" };

// ---------------------------------------------------------------- colours

const colorCache = new Map();

// "#rgb", "#rrggbb" or "#rrggbbaa" → [r, g, b, a] (0-255).
export function parseColor(color) {
  let parsed = colorCache.get(color);
  if (parsed) return parsed;
  let hex = String(color).replace("#", "");
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  const value = Number.parseInt(hex.slice(0, 6), 16) || 0;
  const alpha = hex.length >= 8 ? Number.parseInt(hex.slice(6, 8), 16) : 255;
  parsed = [(value >> 16) & 255, (value >> 8) & 255, value & 255, alpha];
  colorCache.set(color, parsed);
  return parsed;
}

function toHex(r, g, b, a = 255) {
  const part = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}${a < 255 ? part(a) : ""}`;
}

// Mix two colours: amount 0 is `a`, 1 is `b`.
export function mix(a, b, amount) {
  const [r1, g1, b1] = parseColor(a);
  const [r2, g2, b2] = parseColor(b);
  return toHex(r1 + (r2 - r1) * amount, g1 + (g2 - g1) * amount, b1 + (b2 - b1) * amount);
}
export const shade = (color, amount) => (amount < 0 ? mix(color, "#000000", -amount) : mix(color, "#ffffff", amount));
export const withAlpha = (color, alpha) => {
  const [r, g, b] = parseColor(color);
  return toHex(r, g, b, alpha * 255);
};

// ---------------------------------------------------------------- seeded randomness (same as task-shapes.js)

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

// A cheap per-pixel hash for dithering and scattering (deterministic).
export function noise(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------- surfaces

// The browser's surface: one fillRect per call. Use it for small things; big layers go through gridSurface.
export function canvasSurface(ctx) {
  let last = null;
  const fill = (color) => {
    if (color !== last) {
      ctx.fillStyle = color;
      last = color;
    }
  };
  return {
    w: ctx.canvas.width,
    h: ctx.canvas.height,
    px(x, y, color) {
      fill(color);
      ctx.fillRect(Math.floor(x), Math.floor(y), 1, 1);
    },
    rect(x, y, w, h, color) {
      if (w <= 0 || h <= 0) return;
      fill(color);
      ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
    },
  };
}

// A surface in memory: one Uint32 per pixel, bytes R, G, B, A in memory order (so it is ImageData's layout).
export function gridSurface(w, h) {
  const data = new Uint32Array(w * h);
  const bytes = new Uint8Array(data.buffer);
  function put(index, r, g, b, a) {
    if (a >= 255) {
      bytes[index * 4] = r;
      bytes[index * 4 + 1] = g;
      bytes[index * 4 + 2] = b;
      bytes[index * 4 + 3] = 255;
      return;
    }
    if (a <= 0) return;
    const k = index * 4;
    const da = bytes[k + 3] / 255;
    const sa = a / 255;
    const outA = sa + da * (1 - sa);
    bytes[k] = (r * sa + bytes[k] * da * (1 - sa)) / outA;
    bytes[k + 1] = (g * sa + bytes[k + 1] * da * (1 - sa)) / outA;
    bytes[k + 2] = (b * sa + bytes[k + 2] * da * (1 - sa)) / outA;
    bytes[k + 3] = outA * 255;
  }
  const surface = {
    w,
    h,
    data,
    bytes,
    px(x, y, color) {
      x = Math.floor(x);
      y = Math.floor(y);
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const [r, g, b, a] = parseColor(color);
      put(y * w + x, r, g, b, a);
    },
    rect(x, y, rw, rh, color) {
      const x0 = Math.max(0, Math.floor(x));
      const y0 = Math.max(0, Math.floor(y));
      const x1 = Math.min(w, Math.floor(x) + Math.floor(rw));
      const y1 = Math.min(h, Math.floor(y) + Math.floor(rh));
      if (x1 <= x0 || y1 <= y0) return;
      const [r, g, b, a] = parseColor(color);
      if (a >= 255) {
        const packed = (255 << 24) | (b << 16) | (g << 8) | r;
        for (let yy = y0; yy < y1; yy += 1) data.fill(packed >>> 0, yy * w + x0, yy * w + x1);
        return;
      }
      for (let yy = y0; yy < y1; yy += 1) for (let xx = x0; xx < x1; xx += 1) put(yy * w + xx, r, g, b, a);
    },
    get(x, y) {
      if (x < 0 || y < 0 || x >= w || y >= h) return null;
      const k = (y * w + x) * 4;
      return bytes[k + 3] ? toHex(bytes[k], bytes[k + 1], bytes[k + 2], bytes[k + 3]) : null;
    },
    toPNG(scale = 1) {
      return encodePNG(bytes, w, h, Math.max(1, Math.floor(scale)));
    },
    toSvg({ scale = 1 } = {}) {
      const parts = [];
      for (let yy = 0; yy < h; yy += 1) {
        let runStart = 0;
        let runColor = null;
        for (let xx = 0; xx <= w; xx += 1) {
          const color = xx < w ? surface.get(xx, yy) : null;
          if (color !== runColor) {
            if (runColor) parts.push(`<rect x="${runStart}" y="${yy}" width="${xx - runStart}" height="1" fill="${runColor.slice(0, 7)}"${runColor.length > 7 ? ` fill-opacity="${(Number.parseInt(runColor.slice(7), 16) / 255).toFixed(2)}"` : ""}/>`);
            runStart = xx;
            runColor = color;
          }
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * scale}" height="${h * scale}" shape-rendering="crispEdges">${parts.join("")}</svg>`;
    },
  };
  return surface;
}

// A surface that draws into another one, shifted (and optionally clipped to a box).
export function offsetSurface(surface, dx, dy, clip = null) {
  const inside = clip ? (x, y) => x >= clip.x && y >= clip.y && x < clip.x + clip.w && y < clip.y + clip.h : () => true;
  return {
    w: surface.w,
    h: surface.h,
    px(x, y, color) {
      if (inside(x, y)) surface.px(x + dx, y + dy, color);
    },
    rect(x, y, w, h, color) {
      if (clip) {
        const x0 = Math.max(x, clip.x);
        const y0 = Math.max(y, clip.y);
        const x1 = Math.min(x + w, clip.x + clip.w);
        const y1 = Math.min(y + h, clip.y + clip.h);
        if (x1 > x0 && y1 > y0) surface.rect(x0 + dx, y0 + dy, x1 - x0, y1 - y0, color);
        return;
      }
      surface.rect(x + dx, y + dy, w, h, color);
    },
  };
}

// ---------------------------------------------------------------- PNG (no packages: zlib when Node has it, else stored blocks)

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes) {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function zlibStored(raw) {
  const blocks = Math.max(1, Math.ceil(raw.length / 65535));
  const out = new Uint8Array(2 + raw.length + blocks * 5 + 4);
  out[0] = 0x78;
  out[1] = 0x01;
  let o = 2;
  for (let i = 0; i < blocks; i += 1) {
    const start = i * 65535;
    const len = Math.min(65535, raw.length - start);
    out[o] = i === blocks - 1 ? 1 : 0;
    out[o + 1] = len & 255;
    out[o + 2] = len >> 8;
    out[o + 3] = ~len & 255;
    out[o + 4] = (~len >> 8) & 255;
    out.set(raw.subarray(start, start + len), o + 5);
    o += 5 + len;
  }
  const adler = adler32(raw);
  out[o] = adler >>> 24;
  out[o + 1] = (adler >>> 16) & 255;
  out[o + 2] = (adler >>> 8) & 255;
  out[o + 3] = adler & 255;
  return out;
}

function encodePNG(rgba, w, h, scale) {
  const W = w * scale;
  const H = h * scale;
  const raw = new Uint8Array((W * 4 + 1) * H);
  for (let y = 0; y < H; y += 1) {
    const row = y * (W * 4 + 1);
    raw[row] = 0;
    const sy = Math.floor(y / scale);
    for (let x = 0; x < W; x += 1) {
      const s = (sy * w + Math.floor(x / scale)) * 4;
      raw.set(rgba.subarray(s, s + 4), row + 1 + x * 4);
    }
  }
  const zlib = globalThis.process?.getBuiltinModule?.("node:zlib");
  const compressed = zlib ? new Uint8Array(zlib.deflateSync(raw)) : zlibStored(raw);
  const chunk = (type, body) => {
    const out = new Uint8Array(12 + body.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, body.length);
    for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
    out.set(body, 8);
    view.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  const iv = new DataView(ihdr.buffer);
  iv.setUint32(0, W);
  iv.setUint32(4, H);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", compressed), chunk("IEND", new Uint8Array(0))];
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const png = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    png.set(p, o);
    o += p.length;
  }
  return globalThis.Buffer ? globalThis.Buffer.from(png.buffer, png.byteOffset, png.byteLength) : png;
}

// ---------------------------------------------------------------- sprites

// rows: strings; "." is transparent, any other character a key of `colors`. recolor: { char: colour } on top.
export function sprite(s, rows, colors, x, y, { flipX = false, recolor = null, tint = null, alpha = 1 } = {}) {
  const width = rows[0]?.length ?? 0;
  for (let ry = 0; ry < rows.length; ry += 1) {
    const row = rows[ry];
    for (let rx = 0; rx < row.length; rx += 1) {
      const ch = row[rx];
      if (ch === ".") continue;
      let color = (recolor && recolor[ch]) || colors[ch];
      if (!color) continue;
      if (tint) color = mix(color, tint.color, tint.amount);
      if (alpha < 1) color = withAlpha(color, alpha);
      s.px(x + (flipX ? width - 1 - rx : rx), y + ry, color);
    }
  }
}

export function paintRobot(s, key, frame, x, y, options = {}) {
  const robot = ROBOTS[key];
  const rows = robot.frames[frame] ?? robot.frames.rest;
  sprite(s, rows, robot.colors, x, y, options);
}

// look: { hair, skin, shirt, pants, shoe } colours. dir: "down" | "up" | "left" | "right".
export function paintPlayer(s, look, dir, step, x, y, options = {}) {
  const set = dir === "left" || dir === "right" ? PLAYER.frames.side : PLAYER.frames[dir] ?? PLAYER.frames.down;
  const rows = set[step % set.length];
  const colors = { ...PLAYER.colors };
  for (const [ch, slot] of Object.entries(PLAYER.slotKeys)) colors[ch] = look?.[slot] ?? PLAYER.defaults[slot];
  sprite(s, rows, colors, x, y, { ...options, flipX: dir === "left" });
}

// A 16×16 crop of the robot's head (rest frame), for the dialogue box.
const PORTRAIT_TOP = { mira: 4, bram: 0, toma: 0, nixie: 0, mendel: 0 };
export function portrait(robotKey) {
  const robot = ROBOTS[robotKey];
  if (!robot) return null;
  const rows = robot.frames.rest;
  const x0 = Math.max(0, Math.floor((robot.w - 16) / 2));
  const y0 = PORTRAIT_TOP[robotKey] ?? 0;
  const out = [];
  for (let y = y0; y < y0 + 16; y += 1) out.push((rows[y] ?? "".padEnd(robot.w, ".")).slice(x0, x0 + 16).padEnd(16, "."));
  return out;
}

// ---------------------------------------------------------------- the pixel fonts (drawn by code, no system fonts)

// Each glyph: "<width> <row>…", a row as hex bits, bit 0 the leftmost column. 5x7: rows 0-6 above the baseline,
// 7-8 the descender. 3x5: capitals only (lower case is drawn as capitals).
const GLYPHS_5 = {" ":"3 0 0 0 0 0 0 0","A":"5 e 11 11 1f 11 11 11","B":"5 f 11 11 f 11 11 f","C":"5 e 11 1 1 1 11 e","D":"5 f 11 11 11 11 11 f","E":"5 1f 1 1 f 1 1 1f","F":"5 1f 1 1 f 1 1 1","G":"5 e 11 1 1d 11 11 1e","H":"5 11 11 11 1f 11 11 11","I":"3 7 2 2 2 2 2 7","J":"5 1c 8 8 8 8 9 6","K":"5 11 9 5 3 5 9 11","L":"5 1 1 1 1 1 1 1f","M":"5 11 1b 15 15 11 11 11","N":"5 11 11 13 15 19 11 11","O":"5 e 11 11 11 11 11 e","P":"5 f 11 11 f 1 1 1","Q":"5 e 11 11 11 15 9 16","R":"5 f 11 11 f 5 9 11","S":"5 1e 1 1 e 10 10 f","T":"5 1f 4 4 4 4 4 4","U":"5 11 11 11 11 11 11 e","V":"5 11 11 11 11 11 a 4","W":"5 11 11 11 15 15 15 a","X":"5 11 11 a 4 a 11 11","Y":"5 11 11 a 4 4 4 4","Z":"5 1f 10 8 4 2 1 1f","a":"4 0 0 6 8 e 9 e","b":"4 1 1 7 9 9 9 7","c":"3 0 0 6 1 1 1 6","d":"4 8 8 e 9 9 9 e","e":"4 0 0 6 9 f 1 6","f":"4 c 2 7 2 2 2 2","g":"4 0 0 e 9 9 e 8 8 6","h":"4 1 1 7 9 9 9 9","i":"1 1 0 1 1 1 1 1","j":"3 4 0 4 4 4 4 4 4 3","k":"4 1 1 9 5 3 5 9","l":"2 1 1 1 1 1 1 2","m":"5 0 0 f 15 15 15 15","n":"4 0 0 7 9 9 9 9","o":"4 0 0 6 9 9 9 6","p":"4 0 0 7 9 9 7 1 1 1","q":"4 0 0 e 9 9 e 8 8 8","r":"3 0 0 5 3 1 1 1","s":"3 0 0 6 1 2 4 3","t":"3 2 2 7 2 2 2 4","u":"4 0 0 9 9 9 9 e","v":"5 0 0 11 11 a a 4","w":"5 0 0 11 15 15 15 a","x":"4 0 0 9 9 6 9 9","y":"4 0 0 9 9 9 e 8 8 6","z":"4 0 0 f 8 6 1 f","0":"5 e 11 19 15 13 11 e","1":"3 2 3 2 2 2 2 7","2":"5 e 11 10 8 4 2 1f","3":"5 f 10 10 e 10 10 f","4":"5 8 c a 9 1f 8 8","5":"5 1f 1 f 10 10 11 e","6":"5 e 1 1 f 11 11 e","7":"5 1f 10 8 4 2 2 2","8":"5 e 11 11 e 11 11 e","9":"5 e 11 11 1e 10 10 e",".":"1 0 0 0 0 0 0 1",",":"2 0 0 0 0 0 2 2 1",":":"1 0 0 1 0 0 1 0",";":"2 0 0 2 0 0 2 2 1","!":"1 1 1 1 1 1 0 1","?":"5 e 11 10 8 4 0 4","'":"1 1 1 0 0 0 0 0","\"":"3 5 5 0 0 0 0 0","-":"4 0 0 0 f 0 0 0","_":"5 0 0 0 0 0 0 1f","+":"5 0 4 4 1f 4 4 0","=":"4 0 0 f 0 f 0 0","/":"5 10 8 8 4 2 2 1","\\":"5 1 2 2 4 8 8 10","(":"2 2 1 1 1 1 1 2",")":"2 1 2 2 2 2 2 1","[":"2 3 1 1 1 1 1 3","]":"2 3 2 2 2 2 2 3","<":"4 8 4 2 1 2 4 8",">":"4 1 2 4 8 4 2 1","#":"5 a a 1f a 1f a a","%":"5 13 13 8 4 2 19 19","&":"5 6 9 5 2 15 9 16","*":"5 0 4 15 e 15 4 0","@":"5 e 11 1d 15 1d 1 e","$":"5 4 1e 5 e 14 f 4","|":"1 1 1 1 1 1 1 1","`":"2 1 2 0 0 0 0 0","~":"5 0 0 12 d 0 0 0","^":"5 4 a 11 0 0 0 0","{":"3 4 2 2 1 2 2 4","}":"3 1 2 2 4 2 2 1","…":"5 0 0 0 0 0 0 15","—":"6 0 0 0 3f 0 0 0","–":"5 0 0 0 1f 0 0 0","→":"6 0 8 10 3f 10 8 0","←":"6 0 4 2 3f 2 4 0","·":"1 0 0 0 1 0 0 0","✓":"5 0 10 18 d 7 2 0","✕":"5 0 11 a 4 a 11 0","★":"5 4 4 1f e a 11 0","é":"4 4 2 6 9 f 1 6","č":"3 5 2 6 1 1 1 6","ć":"3 4 2 6 1 1 1 6","š":"3 5 2 6 1 2 4 3","ž":"4 9 6 f 8 6 1 f","đ":"4 c 8 e 9 9 9 e"};
const GLYPHS_3 = {" ":"2 0 0 0 0 0","A":"3 2 5 7 5 5","B":"3 3 5 3 5 3","C":"3 6 1 1 1 6","D":"3 3 5 5 5 3","E":"3 7 1 3 1 7","F":"3 7 1 3 1 1","G":"3 6 1 5 5 6","H":"3 5 5 7 5 5","I":"3 7 2 2 2 7","J":"3 4 4 4 5 2","K":"3 5 5 3 5 5","L":"3 1 1 1 1 7","M":"3 5 7 7 5 5","N":"3 3 5 5 5 5","O":"3 2 5 5 5 2","P":"3 3 5 3 1 1","Q":"3 2 5 5 3 6","R":"3 3 5 3 5 5","S":"3 6 1 2 4 3","T":"3 7 2 2 2 2","U":"3 5 5 5 5 7","V":"3 5 5 5 2 2","W":"3 5 5 7 7 5","X":"3 5 5 2 5 5","Y":"3 5 5 2 2 2","Z":"3 7 4 2 1 7","0":"3 7 5 5 5 7","1":"3 2 3 2 2 7","2":"3 3 4 2 1 7","3":"3 3 4 2 4 3","4":"3 5 5 7 4 4","5":"3 7 1 3 4 3","6":"3 6 1 7 5 7","7":"3 7 4 2 2 2","8":"3 7 5 7 5 7","9":"3 7 5 7 4 3",".":"1 0 0 0 0 1",",":"1 0 0 0 1 1",":":"1 0 1 0 1 0","!":"1 1 1 1 0 1","?":"3 3 4 2 0 2","-":"3 0 0 7 0 0","+":"3 0 2 7 2 0","/":"3 4 4 2 1 1","(":"2 2 1 1 1 2",")":"2 1 2 2 2 1","'":"1 1 1 0 0 0","\"":"3 5 5 0 0 0","#":"3 5 7 5 7 5","%":"3 5 4 2 1 5","&":"3 2 5 2 5 6","*":"3 5 2 5 0 0","=":"3 0 7 0 7 0","<":"3 4 2 1 2 4",">":"3 1 2 4 2 1","_":"3 0 0 0 0 7","…":"5 0 0 0 0 15","—":"4 0 0 f 0 0","–":"3 0 0 7 0 0","·":"1 0 0 1 0 0","→":"4 0 4 f 4 0","←":"4 0 2 f 2 0","✓":"3 0 4 4 5 2","✕":"3 0 5 2 5 0","[":"2 3 1 1 1 3","]":"2 3 2 2 2 3","|":"1 1 1 1 1 1","@":"3 7 5 5 1 6","$":"3 6 3 2 6 3","★":"3 2 7 2 5 0"};

function decodeGlyphs(table) {
  const out = new Map();
  for (const [ch, spec] of Object.entries(table)) {
    const [width, ...rows] = spec.split(" ");
    out.set(ch, { w: Number(width), rows: rows.map((r) => Number.parseInt(r, 16)) });
  }
  return out;
}
const FONTS = {
  "5x7": { glyphs: decodeGlyphs(GLYPHS_5), height: 7, lineHeight: 10, gap: 1, space: 3 },
  "3x5": { glyphs: decodeGlyphs(GLYPHS_3), height: 5, lineHeight: 7, gap: 1, space: 2 },
};
const FOLD = { "’": "'", "‘": "'", "“": '"', "”": '"', "×": "x", "✔": "✓", "✗": "✕", "•": "·", "❗": "!", "Č": "C", "Ć": "C", "Š": "S", "Ž": "Z", "Đ": "D" };

function glyphFor(font, ch) {
  const f = FONTS[font];
  if (font === "3x5") ch = ch.toUpperCase();
  let glyph = f.glyphs.get(ch) ?? f.glyphs.get(FOLD[ch]);
  if (!glyph && font === "3x5") glyph = f.glyphs.get(ch.normalize("NFD")[0]?.toUpperCase());
  if (!glyph) glyph = f.glyphs.get(ch.normalize("NFD")[0]) ?? f.glyphs.get("?");
  return glyph;
}

export function textWidth(str, font = "5x7") {
  const f = FONTS[font];
  let width = 0;
  for (const ch of String(str)) width += (ch === " " ? f.space : glyphFor(font, ch).w) + f.gap;
  return Math.max(0, width - f.gap);
}

// Splits text into lines no wider than maxWidth, on words (a word too long for a line is cut).
export function wrapText(str, font = "5x7", maxWidth = Infinity) {
  const lines = [];
  for (const paragraph of String(str).split("\n")) {
    let line = "";
    for (const word of paragraph.split(/ +/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (textWidth(candidate, font) <= maxWidth || !line) {
        if (textWidth(candidate, font) > maxWidth && !line) {
          let cut = word;
          while (cut.length > 1 && textWidth(cut, font) > maxWidth) cut = cut.slice(0, -1);
          lines.push(cut);
          line = word.slice(cut.length);
        } else line = candidate;
      } else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

// Draws text; wraps on words when maxWidth is given. Returns { w, h } of what was drawn.
// shadow: a colour drawn one pixel below (and right) for legibility on busy ground.
export function text(s, str, x, y, color, { font = "5x7", maxWidth = Infinity, lineHeight = null, shadow = null, maxLines = Infinity } = {}) {
  const f = FONTS[font];
  const lh = lineHeight ?? f.lineHeight;
  let lines = wrapText(str, font, maxWidth);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];
    while (last && textWidth(`${last}…`, font) > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last.trimEnd()}…`;
  }
  let widest = 0;
  lines.forEach((line, index) => {
    let cx = x;
    const cy = y + index * lh;
    for (const ch of line) {
      if (ch === " ") {
        cx += f.space + f.gap;
        continue;
      }
      const glyph = glyphFor(font, ch);
      for (let ry = 0; ry < glyph.rows.length; ry += 1) {
        const bits = glyph.rows[ry];
        if (!bits) continue;
        for (let rx = 0; rx < glyph.w; rx += 1) {
          if (!(bits & (1 << rx))) continue;
          if (shadow) s.px(cx + rx + 1, cy + ry + 1, shadow);
          s.px(cx + rx, cy + ry, color);
        }
      }
      cx += glyph.w + f.gap;
    }
    widest = Math.max(widest, cx - x - f.gap);
  });
  return { w: Math.max(0, widest), h: lines.length ? (lines.length - 1) * lh + f.height : 0, lines: lines.length };
}

// Text with a one-pixel outline all round (signs and tags over busy ground).
export function outlinedText(s, str, x, y, color, outline = OUTLINE, options = {}) {
  const ring = { px: (px, py, c) => s.px(px, py, c), rect: s.rect };
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) text(offsetSurface(ring, dx, dy), str, x, y, outline, options);
  return text(s, str, x, y, color, options);
}

// ---------------------------------------------------------------- small drawing helpers

// A filled box with a one-pixel outline; with fill null, only the outline.
export function box(s, x, y, w, h, fill, outline = OUTLINE) {
  if (outline && fill) s.rect(x, y, w, h, outline);
  else if (outline) {
    s.rect(x, y, w, 1, outline);
    s.rect(x, y + h - 1, w, 1, outline);
    s.rect(x, y, 1, h, outline);
    s.rect(x + w - 1, y, 1, h, outline);
  }
  if (fill) s.rect(x + (outline ? 1 : 0), y + (outline ? 1 : 0), w - (outline ? 2 : 0), h - (outline ? 2 : 0), fill);
}
const hline = (s, x, y, w, c) => s.rect(x, y, w, 1, c);
const vline = (s, x, y, h, c) => s.rect(x, y, 1, h, c);
function dither(s, x, y, w, h, a, b, seed = 0) {
  for (let yy = 0; yy < h; yy += 1) for (let xx = 0; xx < w; xx += 1) s.px(x + xx, y + yy, (xx + yy + seed) % 2 ? a : b);
}
// Paints an ASCII mask: each character maps through `palette`; "." is skipped.
function mask(s, rows, palette, x, y, scale = 1, flipX = false) {
  for (let ry = 0; ry < rows.length; ry += 1) {
    const row = rows[ry];
    for (let rx = 0; rx < row.length; rx += 1) {
      const color = palette[row[rx]];
      if (!color) continue;
      const px = flipX ? row.length - 1 - rx : rx;
      if (scale === 1) s.px(x + px, y + ry, color);
      else s.rect(x + px * scale, y + ry * scale, scale, scale, color);
    }
  }
}
// A pole with a flag-like plate: the shape most signs share.
function post(s, x, y, h, wood = "#7a4a26") {
  s.rect(x, y, 3, h, OUTLINE);
  s.rect(x + 1, y, 1, h - 1, wood);
}

// ---------------------------------------------------------------- biomes

// One per project, picked from the plan title's hash. ground: [base, alt, dark, light]; road: [a, b, edge];
// yard: [lane A, lane B, path]; ink: text on the ground; deco: what grows or lies around.
export const BIOMES = {
  meadow: { name: "meadow", ground: ["#4f8f3a", "#58993f", "#447e34", "#73b352"], road: ["#c9a66b", "#bb975c", "#8c6a3c"], yard: ["#5f9a44", "#68a24a", "#b89a62"], lot: "#a89470", ink: "#16121f", glow: "#fff1a8", deco: ["tuft", "flower", "stone", "tuft", "bush"], accent: "#f6e6c8", sky: "#9fd3f0" },
  sand: { name: "sand", ground: ["#e1c07d", "#d8b470", "#c9a160", "#efd49a"], road: ["#b48d58", "#a5804c", "#7a5a32"], yard: ["#c99f5e", "#d1aa68", "#a8875a"], lot: "#9c7c52", ink: "#16121f", glow: "#fff1a8", deco: ["pebble", "cactus", "pebble", "bones"], accent: "#7a4a26", sky: "#f5d7a0" },
  snow: { name: "snow", ground: ["#e7edf5", "#dde5ef", "#c9d4e3", "#ffffff"], road: ["#9aa6b8", "#8d99ab", "#5a667a"], yard: ["#d6e0ec", "#dee7f1", "#a3b0c2"], lot: "#b8c4d4", ink: "#16121f", glow: "#fff1a8", deco: ["drift", "pine", "stone", "drift"], accent: "#3d6aa8", sky: "#c9dcf0" },
  neon: { name: "neon", ground: ["#1f1a3a", "#231d42", "#18142e", "#2e2858"], road: ["#2b2b36", "#33334a", "#b9a7d9"], yard: ["#251f47", "#2a234f", "#3a3266"], lot: "#4a4270", ink: "#f6e6c8", glow: "#fff1a8", deco: ["crystal", "lamp", "cable", "crystal", "tuft"], accent: "#6ff0dc", sky: "#12162a" },
  rust: { name: "rust", ground: ["#7a4a26", "#71431f", "#5a341a", "#8a5630"], road: ["#3d2a1e", "#47321f", "#b8661a"], yard: ["#6b4022", "#734626", "#9a6a3a"], lot: "#8a6a4a", ink: "#f6e6c8", glow: "#ffcf4d", deco: ["bolt", "scrap", "pipe", "bolt"], accent: "#ffcf4d", sky: "#2a1408" },
};
export const BIOME_NAMES = Object.keys(BIOMES);

function paintDeco(s, biome, kind, x, y, r) {
  const g = biome.ground;
  switch (kind) {
    case "tuft":
      s.px(x, y, g[3]);
      s.px(x + 2, y, g[3]);
      s.px(x + 1, y + 1, g[3]);
      s.px(x + 1, y - 1, shade(g[3], 0.15));
      break;
    case "flower": {
      const petal = ["#f6e6c8", "#ffcf4d", "#e2443f", "#b9a7d9"][Math.floor(r * 4)];
      s.px(x + 1, y + 2, g[2]);
      s.px(x + 1, y, petal);
      s.px(x, y + 1, petal);
      s.px(x + 2, y + 1, petal);
      s.px(x + 1, y + 1, "#ffcf4d");
      break;
    }
    case "bush":
      s.rect(x - 1, y - 2, 5, 1, OUTLINE);
      s.rect(x - 2, y - 1, 7, 3, OUTLINE);
      s.rect(x - 1, y + 2, 5, 1, OUTLINE);
      s.rect(x - 1, y - 1, 5, 3, shade(g[2], -0.05));
      s.rect(x, y - 1, 2, 1, g[3]);
      break;
    case "stone":
    case "pebble":
      s.rect(x, y, 3, 2, OUTLINE);
      s.rect(x, y, 2, 1, "#9aa0a8");
      break;
    case "cactus":
      s.rect(x + 1, y - 4, 3, 7, OUTLINE);
      s.rect(x + 2, y - 3, 1, 6, "#4f8f3a");
      s.rect(x - 1, y - 2, 2, 3, OUTLINE);
      s.px(x, y - 1, "#4f8f3a");
      break;
    case "bones":
      hline(s, x, y, 4, "#f6e6c8");
      s.px(x, y - 1, "#f6e6c8");
      s.px(x + 3, y + 1, "#f6e6c8");
      break;
    case "drift":
      hline(s, x, y, 4, "#ffffff");
      hline(s, x + 1, y + 1, 4, g[2]);
      break;
    case "pine":
      s.rect(x + 2, y + 2, 1, 2, "#5a341a");
      s.rect(x + 1, y - 2, 3, 4, "#2c5a3a");
      s.rect(x, y, 5, 2, "#2c5a3a");
      s.px(x + 2, y - 3, "#2c5a3a");
      s.px(x + 1, y - 1, "#ffffff");
      break;
    case "crystal":
      s.px(x + 1, y - 2, "#6ff0dc");
      s.rect(x, y - 1, 3, 2, "#2a8f88");
      s.px(x + 1, y - 1, "#6ff0dc");
      s.px(x + 1, y + 1, OUTLINE);
      break;
    case "lamp":
      s.px(x + 1, y - 1, "#fff1a8");
      s.px(x, y, withAlpha("#fff1a8", 0.4));
      s.px(x + 2, y, withAlpha("#fff1a8", 0.4));
      s.px(x + 1, y, "#ffe07a");
      break;
    case "cable":
      hline(s, x, y, 5, "#12162a");
      s.px(x + 5, y + 1, "#12162a");
      break;
    case "bolt":
      s.rect(x, y, 2, 2, "#aab1ba");
      s.px(x + 1, y + 1, "#6b7079");
      break;
    case "scrap":
      s.rect(x, y, 4, 2, "#5a341a");
      hline(s, x, y, 3, "#b8661a");
      break;
    case "pipe":
      hline(s, x, y, 6, "#6b7079");
      hline(s, x, y + 1, 6, "#2b2b36");
      break;
    default:
  }
}

// One 16×16 ground tile at tile coordinates (tx, ty): the base, a little dither, now and then a decoration.
export function paintGround(s, biome, tx, ty, seed = 0, { deco = true } = {}) {
  const b = typeof biome === "string" ? BIOMES[biome] : biome;
  const x0 = tx * 16;
  const y0 = ty * 16;
  const tileNoise = noise(tx, ty, seed);
  s.rect(x0, y0, 16, 16, tileNoise < 0.5 ? b.ground[0] : b.ground[1]);
  for (let i = 0; i < 6; i += 1) {
    const n = noise(tx * 31 + i, ty * 17 - i, seed + 7);
    const px = x0 + Math.floor(n * 16);
    const py = y0 + Math.floor(noise(tx + i * 5, ty * 3 + i, seed + 3) * 16);
    s.px(px, py, i % 3 === 0 ? b.ground[3] : b.ground[2]);
  }
  if (deco && tileNoise > 0.82) {
    const kind = b.deco[Math.floor(noise(tx, ty, seed + 11) * b.deco.length)];
    paintDeco(s, b, kind, x0 + 4 + Math.floor(noise(tx, ty, seed + 5) * 8), y0 + 5 + Math.floor(noise(ty, tx, seed + 9) * 7), noise(ty, tx, seed + 13));
  }
}

export function paintRoad(s, biome, x, y, w, h, seed = 0) {
  const b = typeof biome === "string" ? BIOMES[biome] : biome;
  s.rect(x, y, w, h, b.road[0]);
  for (let yy = y; yy < y + h; yy += 1) for (let xx = x; xx < x + w; xx += 1) if (noise(xx, yy, seed) < 0.08) s.px(xx, yy, b.road[1]);
  hline(s, x, y, w, b.road[2]);
  hline(s, x, y + h - 1, w, shade(b.road[2], -0.3));
  if (b.name === "neon" || b.name === "rust") {
    // a dashed centre line, lit
    for (let xx = x + 4; xx < x + w - 4; xx += 12) hline(s, xx, y + Math.floor(h / 2), 6, withAlpha(b.road[2], 0.55));
  }
}

// ---------------------------------------------------------------- things (buildings, signs, props)

const THING_SIZES = {
  gate: { w: 48, h: 48, solids: [{ x: 0, y: 28, w: 12, h: 20 }, { x: 36, y: 28, w: 12, h: 20 }] },
  stand: { w: 48, h: 32, solids: [{ x: 8, y: 12, w: 32, h: 20 }] },
  plantable: { w: 48, h: 32, solids: [{ x: 2, y: 10, w: 44, h: 20 }] },
  charter: { w: 64, h: 64, solids: [{ x: 4, y: 20, w: 56, h: 40 }] },
  works: { w: 64, h: 64, solids: [{ x: 4, y: 20, w: 56, h: 40 }] },
  vault: { w: 64, h: 64, solids: [{ x: 4, y: 20, w: 56, h: 40 }] },
  cornerstone: { w: 64, h: 64, solids: [{ x: 4, y: 20, w: 56, h: 40 }] },
  checkpoint: { w: 48, h: 32, solids: [{ x: 0, y: 8, w: 20, h: 24 }] },
  board: { w: 32, h: 32, solids: [{ x: 2, y: 16, w: 28, h: 14 }] },
  depot: { w: 64, h: 32, solids: [{ x: 0, y: 6, w: 64, h: 26 }] },
  dock: { w: 96, h: 32, solids: [{ x: 0, y: 16, w: 96, h: 16 }] },
  yardsign: { w: 48, h: 32, solids: [{ x: 8, y: 22, w: 32, h: 8 }] },
  lanesign: { w: 16, h: 16, solids: [] },
  pad: { w: 128, h: 112, solids: [{ x: 8, y: 8, w: 112, h: 96 }] },
};

export function thingSize(kind) {
  const size = THING_SIZES[kind] ?? { w: 16, h: 16, solids: [] };
  return { w: size.w, h: size.h, solid: size.solids[0] ?? null, solids: size.solids };
}

const WOOD = ["#7a4a26", "#5a341a", "#a8703a"];
const STONE = ["#b9b2a8", "#8f877d", "#dcd6cc"];
const CREAM = ["#f6e6c8", "#d6bf98", "#fff6dc"];

// A staked plot: four stakes and a rope where a building will stand.
function paintStaked(s, x, y, w, h, label, ink) {
  const rope = "#d6bf98";
  for (let xx = x + 4; xx < x + w - 4; xx += 1) if (Math.floor(xx / 2) % 2 === 0) {
    s.px(xx, y + 4, rope);
    s.px(xx, y + h - 6, rope);
  }
  for (let yy = y + 4; yy < y + h - 6; yy += 1) if (Math.floor(yy / 2) % 2 === 0) {
    s.px(x + 4, yy, rope);
    s.px(x + w - 5, yy, rope);
  }
  for (const [sx, sy] of [[x + 3, y + 1], [x + w - 6, y + 1], [x + 3, y + h - 9], [x + w - 6, y + h - 9]]) post(s, sx, sy, 8, WOOD[0]);
  if (label) {
    const tw = textWidth(label, "3x5");
    box(s, x + Math.floor((w - tw) / 2) - 3, y + Math.floor(h / 2) - 5, tw + 6, 9, "#d6bf98");
    text(s, label, x + Math.floor((w - tw) / 2), y + Math.floor(h / 2) - 3, OUTLINE, { font: "3x5" });
  }
}

function namePlate(s, label, cx, y, fill = "#2b2b36", ink = "#fff1a8") {
  const tw = textWidth(label, "3x5");
  box(s, cx - Math.ceil(tw / 2) - 3, y, tw + 6, 9, fill);
  text(s, label, cx - Math.ceil(tw / 2), y + 2, ink, { font: "3x5" });
}

function windowLit(s, x, y, t, seed) {
  const on = Math.floor(t * 0.7 + seed) % 5 !== 0;
  box(s, x, y, 6, 6, on ? "#ffe07a" : "#3a3266");
  if (on) s.px(x + 1, y + 1, "#fff6cf");
}

// x, y: top-left in px. state: per kind (see the table in the spec). t: seconds, for the few things that move.
export function paintThing(s, kind, x, y, state = null, t = 0, extra = {}) {
  const { w, h } = thingSize(kind);
  switch (kind) {
    case "gate": {
      // two pillars and an arch; a ring of light where the owner arrives
      for (const px of [x, x + 36]) {
        box(s, px, y + 10, 12, 38, STONE[0]);
        s.rect(px + 1, y + 11, 3, 36, STONE[2]);
        s.rect(px + 9, y + 11, 2, 36, STONE[1]);
        for (let yy = y + 18; yy < y + 46; yy += 7) hline(s, px + 1, yy, 10, STONE[1]);
      }
      box(s, x - 2, y + 4, 52, 9, "#d9a13a");
      hline(s, x - 1, y + 5, 50, "#ffcf4d");
      text(s, "LOXPER", x + 12, y + 6, OUTLINE, { font: "3x5" });
      s.rect(x + 22, y, 4, 4, OUTLINE);
      s.px(x + 23, y + 1, Math.floor(t * 2) % 2 ? "#fff1a8" : "#ffcf4d");
      s.px(x + 24, y + 1, "#fff1a8");
      // the arrival ring on the ground
      const ring = withAlpha("#fff1a8", 0.5 + 0.2 * Math.sin(t * 3));
      for (let i = 0; i < 14; i += 1) {
        s.px(x + 17 + i, y + 42, ring);
        s.px(x + 17 + i, y + 47, ring);
      }
      vline(s, x + 16, y + 43, 4, ring);
      vline(s, x + 31, y + 43, 4, ring);
      break;
    }
    case "stand": {
      // Sveta's stand: a round gold-rimmed platform (the 3D page's platform, from above)
      const conducting = state === "conducting";
      box(s, x + 6, y + 12, 36, 18, "#2b2b36");
      s.rect(x + 4, y + 16, 40, 10, OUTLINE);
      s.rect(x + 5, y + 17, 38, 8, "#3a3266");
      hline(s, x + 7, y + 12, 34, "#d9a13a");
      hline(s, x + 7, y + 13, 34, conducting ? "#fff1a8" : "#9a6c1f");
      hline(s, x + 5, y + 24, 38, "#9a6c1f");
      for (let i = 0; i < 5; i += 1) s.px(x + 9 + i * 7, y + 20, conducting && Math.floor(t * 4 + i) % 2 ? "#fff1a8" : "#d9a13a");
      box(s, x + 14, y + 26, 20, 5, "#9a6c1f");
      break;
    }
    case "plantable": {
      box(s, x + 2, y + 10, 44, 16, WOOD[0]);
      hline(s, x + 3, y + 11, 42, WOOD[2]);
      s.rect(x + 4, y + 26, 3, 5, OUTLINE);
      s.rect(x + 41, y + 26, 3, 5, OUTLINE);
      if (state === "draft" || state === "approved") {
        const paper = state === "approved" ? "#2f5fb3" : "#f6e6c8";
        box(s, x + 8, y + 2, 32, 20, paper);
        const line = state === "approved" ? "#9fd3f0" : "#d6bf98";
        for (let yy = y + 6; yy < y + 19; yy += 3) hline(s, x + 11, yy, 18 + ((yy / 3) % 2) * 6, line);
        const stamp = state === "approved" ? "#4ADE80" : "#e2443f";
        box(s, x + 26, y + 12, 12, 8, null, stamp);
        text(s, state === "approved" ? "OK" : "DR", x + 28, y + 14, stamp, { font: "3x5" });
      } else {
        // nothing on the table yet: a pencil and a blank sheet
        box(s, x + 14, y + 6, 20, 12, "#efe6d4");
        hline(s, x + 18, y + 10, 10, "#d6bf98");
        s.rect(x + 30, y + 14, 8, 2, "#ffcf4d");
      }
      break;
    }
    case "charter":
    case "works":
    case "vault":
    case "cornerstone": {
      const labels = { charter: "CHARTER", works: "WORKS", vault: "VAULT", cornerstone: "CORNERSTONE" };
      if (state !== "built") {
        paintStaked(s, x + 2, y + 12, 60, 50, null);
        namePlate(s, labels[kind], x + 32, y + 30, "#d6bf98", OUTLINE);
        text(s, "NOT WRITTEN", x + 11, y + 42, extra.ink ?? INK, { font: "3x5", shadow: OUTLINE });
        break;
      }
      paintBuilding(s, kind, x, y, t);
      namePlate(s, labels[kind], x + 32, y + 54);
      break;
    }
    case "checkpoint": {
      // a booth and a boom: down (striped) while something waits, up when every item is ticked
      box(s, x, y + 8, 20, 24, "#d6bf98");
      box(s, x - 1, y + 5, 22, 5, "#e2443f");
      box(s, x + 4, y + 12, 12, 8, "#9fd3f0");
      s.px(x + 5, y + 13, "#ffffff");
      const allTicked = state === "ticked";
      const lamp = state === "none" ? "#6b7079" : allTicked ? "#4ADE80" : Math.floor(t * 2) % 2 ? "#EF4444" : "#a02a2e";
      box(s, x + 7, y + 1, 6, 5, lamp);
      box(s, x + 20, y + 18, 4, 10, "#6b7079");
      if (allTicked) {
        for (let i = 0; i < 16; i += 1) s.rect(x + 21 + Math.floor(i * 0.3), y + 17 - i, 3, 2, i % 6 < 3 ? "#f6e6c8" : "#e2443f");
      } else {
        box(s, x + 22, y + 18, 26, 4, "#f6e6c8");
        for (let xx = x + 24; xx < x + 46; xx += 6) s.rect(xx, y + 19, 3, 2, "#e2443f");
      }
      if (extra.count) namePlate(s, `${extra.count.provided}/${extra.count.total}`, x + 10, y + 22, "#2b2b36", allTicked ? "#4ADE80" : "#fff1a8");
      break;
    }
    case "board": {
      post(s, x + 4, y + 14, 18);
      post(s, x + 25, y + 14, 18);
      box(s, x, y + 2, 32, 22, WOOD[0]);
      s.rect(x + 2, y + 4, 28, 18, "#c9a66b");
      const notes = Math.min(6, state ?? 0);
      for (let i = 0; i < notes; i += 1) {
        const nx = x + 3 + (i % 3) * 9;
        const ny = y + 5 + Math.floor(i / 3) * 8;
        box(s, nx, ny, 8, 7, ["#fff6cf", "#f6e6c8", "#ffe07a"][i % 3]);
        hline(s, nx + 2, ny + 3, 4, "#d6bf98");
        s.px(nx + 3, ny + 1, "#e2443f");
      }
      if (!notes) text(s, "ALL", x + 10, y + 8, "#7a4a26", { font: "3x5" }) && text(s, "CLEAR", x + 6, y + 14, "#7a4a26", { font: "3x5" });
      break;
    }
    case "depot": {
      // one crate per piece of technology (up to 12 shown)
      const crates = Math.max(0, Math.min(12, state ?? 0));
      box(s, x, y + 22, 64, 10, "#6b7079");
      hline(s, x + 1, y + 23, 62, "#aab1ba");
      for (let i = 0; i < crates; i += 1) {
        const col = i % 6;
        const row = Math.floor(i / 6);
        const cx = x + 2 + col * 10;
        const cy = y + 14 - row * 9;
        const hue = ["#a8703a", "#8a5630", "#b8661a", "#9a6c1f"][(i * 7) % 4];
        box(s, cx, cy, 10, 9, hue);
        s.rect(cx + 1, cy + 1, 8, 1, shade(hue, 0.2));
        vline(s, cx + 4, cy + 1, 7, shade(hue, -0.3));
      }
      if (!crates) text(s, "DEPOT", x + 20, y + 12, extra.ink ?? INK, { font: "3x5", shadow: OUTLINE });
      break;
    }
    case "dock": {
      // the crew's charging dock: four bays with a light each
      box(s, x, y + 16, 96, 16, "#2b2b36");
      hline(s, x + 1, y + 17, 94, "#6b7079");
      for (let i = 0; i < 5; i += 1) {
        const bx = x + 4 + i * 18;
        box(s, bx, y + 20, 16, 9, "#3a3266");
        const color = Object.values(ROBOT_COLOR)[(i + 1) % 5];
        hline(s, bx + 2, y + 26, 12, withAlpha(color, 0.7));
      }
      break;
    }
    case "yardsign": {
      // state: draft | approved | verified | done; extra: { id }
      const plate = { draft: "#d6bf98", approved: "#2f5fb3", verified: "#2DD4BF", done: "#4ADE80" }[state] ?? "#d6bf98";
      const ink = state === "approved" ? "#f6e6c8" : OUTLINE;
      post(s, x + 10, y + 12, 18);
      post(s, x + 35, y + 12, 18);
      box(s, x + 2, y, 44, 22, plate);
      hline(s, x + 3, y + 1, 42, shade(plate, 0.25));
      if (extra.id) outlinedText(s, extra.id, x + 24 - Math.ceil(textWidth(extra.id) / 2), y + 4, ink === OUTLINE ? "#fff6dc" : "#fff6dc", OUTLINE);
      if (extra.label) text(s, extra.label, x + 24 - Math.ceil(textWidth(extra.label, "3x5") / 2), y + 14, ink, { font: "3x5" });
      break;
    }
    case "lanesign": {
      post(s, x + 6, y + 6, 10);
      box(s, x, y, 16, 9, "#d6bf98");
      if (extra.id) text(s, extra.id, x + 8 - Math.ceil(textWidth(extra.id, "3x5") / 2), y + 2, OUTLINE, { font: "3x5" });
      break;
    }
    case "pad": {
      const pw = extra.w ?? w;
      const ph = extra.h ?? h;
      box(s, x, y, pw, ph, "#3a3f4a");
      s.rect(x + 1, y + 1, pw - 2, ph - 2, "#454b57");
      for (let i = 0; i < pw; i += 1) {
        const stripe = Math.floor((i + (y % 8)) / 4) % 2 ? "#ffcf4d" : OUTLINE;
        s.px(x + i, y + 1, stripe);
        s.px(x + i, y + ph - 2, stripe);
      }
      for (let yy = y + 8; yy < y + ph - 4; yy += 8) for (let xx = x + 4; xx < x + pw - 4; xx += 8) s.px(xx, yy, "#525a68");
      namePlate(s, "THE BIG BUILD", x + Math.floor(pw / 2), y + ph - 12, "#2b2b36", "#ffcf4d");
      break;
    }
    default:
      box(s, x, y, w, h, "#888888");
  }
}

function paintBuilding(s, kind, x, y, t) {
  const by = y + 20;
  switch (kind) {
    case "charter": {
      // the charter hall: cream walls, gold roof, a scroll over the door
      box(s, x + 4, by, 56, 34, CREAM[0]);
      for (let i = 0; i < 12; i += 1) hline(s, x + 4 + i * 2, y + 19 - i, 56 - i * 4, i === 0 ? OUTLINE : i % 3 === 0 ? "#9a6c1f" : "#d9a13a");
      hline(s, x + 26, y + 7, 12, OUTLINE);
      box(s, x + 24, by + 16, 16, 18, "#7a4a26");
      s.px(x + 37, by + 25, "#ffcf4d");
      box(s, x + 18, by + 4, 28, 9, "#fff6dc");
      for (let i = 0; i < 4; i += 1) hline(s, x + 21, by + 6 + i * 2 - (i > 1 ? 1 : 0), 22 - i * 4, "#d6bf98");
      s.rect(x + 16, by + 3, 3, 11, "#d6bf98");
      s.rect(x + 45, by + 3, 3, 11, "#d6bf98");
      windowLit(s, x + 9, by + 18, t, 1);
      windowLit(s, x + 49, by + 18, t, 3);
      break;
    }
    case "works": {
      // the works: brick walls, a sawtooth roof, a gear sign and a smoking chimney
      box(s, x + 4, by, 56, 34, "#a24a32");
      for (let yy = by + 3; yy < by + 33; yy += 4) for (let xx = x + 5 + ((yy / 4) % 2) * 3; xx < x + 59; xx += 7) hline(s, xx, yy, 5, "#8a3a26");
      for (let i = 0; i < 4; i += 1) {
        const rx = x + 4 + i * 14;
        for (let k = 0; k < 8; k += 1) hline(s, rx, by - 1 - k, 14 - Math.floor(k * 1.6), k === 0 ? OUTLINE : "#6b7079");
        vline(s, rx + 13, by - 8, 8, OUTLINE);
        s.rect(rx + 9, by - 6, 3, 4, "#9fd3f0");
      }
      box(s, x + 46, y + 2, 8, 12, "#6b7079");
      paintFx(s, "smoke", x + 50, y + 2, t);
      box(s, x + 24, by + 18, 16, 16, "#3a3f4a");
      for (let yy = by + 20; yy < by + 33; yy += 3) hline(s, x + 25, yy, 14, "#525a68");
      paintGear(s, x + 32, by + 9, 6, "#ffcf4d", t);
      windowLit(s, x + 9, by + 20, t, 2);
      windowLit(s, x + 49, by + 20, t, 4);
      break;
    }
    case "vault": {
      // the vault: a stone block with a round door of stacked discs (the database)
      box(s, x + 4, by - 4, 56, 38, STONE[0]);
      for (let yy = by + 2; yy < by + 33; yy += 6) hline(s, x + 5, yy, 54, STONE[1]);
      for (let yy = by - 3; yy < by + 33; yy += 12) for (let xx = x + 12; xx < x + 59; xx += 16) vline(s, xx, yy, 6, STONE[1]);
      box(s, x + 2, by - 8, 60, 5, STONE[1]);
      const cx = x + 32;
      const cy = by + 15;
      for (let r = 13; r >= 0; r -= 1) {
        const color = r === 13 ? OUTLINE : r > 10 ? "#6b7079" : r > 9 ? OUTLINE : r % 3 === 0 ? "#2f5fb3" : "#3d7bd9";
        for (let a = 0; a < 64; a += 1) s.px(cx + Math.round(Math.cos((a / 64) * Math.PI * 2) * r), cy + Math.round(Math.sin((a / 64) * Math.PI * 2) * r), color);
      }
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + t * 0.3;
        s.rect(cx + Math.round(Math.cos(a) * 6) - 1, cy + Math.round(Math.sin(a) * 6) - 1, 2, 2, "#9fd3f0");
      }
      s.rect(cx - 1, cy - 1, 3, 3, "#ffcf4d");
      break;
    }
    case "cornerstone": {
      // the foundation: a plinth, two pillars, the cornerstone with its mark
      box(s, x + 2, by + 22, 60, 12, STONE[1]);
      box(s, x + 6, by + 16, 52, 8, STONE[0]);
      for (const px of [x + 10, x + 46]) {
        box(s, px, by - 8, 8, 25, CREAM[0]);
        vline(s, px + 2, by - 7, 23, CREAM[2]);
        vline(s, px + 5, by - 7, 23, CREAM[1]);
        box(s, px - 2, by - 11, 12, 4, CREAM[1]);
      }
      box(s, x + 6, by - 15, 52, 5, CREAM[0]);
      box(s, x + 22, by + 2, 20, 16, "#d9a13a");
      hline(s, x + 23, by + 3, 18, "#ffcf4d");
      text(s, "1", x + 30, by + 6, OUTLINE, { font: "3x5" });
      s.rect(x + 27, by + 13, 10, 1, "#9a6c1f");
      break;
    }
    default:
  }
}

function paintGear(s, cx, cy, r, color, t) {
  for (let a = 0; a < 48; a += 1) {
    const angle = (a / 48) * Math.PI * 2 + t * 0.8;
    const tooth = a % 6 < 3 ? 1 : 0;
    s.px(cx + Math.round(Math.cos(angle) * (r + tooth)), cy + Math.round(Math.sin(angle) * (r + tooth)), OUTLINE);
    s.px(cx + Math.round(Math.cos(angle) * (r - 1)), cy + Math.round(Math.sin(angle) * (r - 1)), color);
  }
  s.rect(cx - 1, cy - 1, 3, 3, OUTLINE);
}

// ---------------------------------------------------------------- lots: one task, one 48×48 plot

// The same task ID always gives the same part (the 3D page's pick: the first draw of a generator seeded with the ID).
export const SHAPES_BY_KIND = {
  schema: ["discstack"],
  ui: ["screen"],
  research: ["lens", "prism"],
  piece: ["gem", "gear", "arch", "pyramid", "knot", "crystals", "twist"],
};
export function shapeFor(task) {
  const random = createRandom(hashString(task.id ?? task.taskId ?? ""));
  const kind = SHAPES_BY_KIND[task.kind] ? task.kind : task.schemaChange ? "schema" : "piece";
  const options = SHAPES_BY_KIND[kind];
  return options[Math.floor(random() * options.length) % options.length];
}

// A part as a set of cells in a 24×24 box, plus detail lines ("b" dark, "c" light, "k" outline, "g" glass).
function shapeCells(shape) {
  const cells = new Set();
  const details = [];
  const add = (x, y) => cells.add(`${x},${y}`);
  const fillEllipse = (cx, cy, rx, ry) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y += 1)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) add(x, y);
  };
  const fillRect = (x0, y0, w, h) => {
    for (let y = y0; y < y0 + h; y += 1) for (let x = x0; x < x0 + w; x += 1) add(x, y);
  };
  switch (shape) {
    case "discstack":
      for (let i = 0; i < 3; i += 1) {
        fillEllipse(11.5, 6 + i * 6, 8.5, 3.2);
        fillRect(3, 6 + i * 6, 18, 4);
      }
      fillEllipse(11.5, 19, 8.5, 3.2);
      for (let i = 1; i < 3; i += 1) for (let x = 4; x < 20; x += 1) details.push([x, 6 + i * 6 + 3 - Math.round(Math.abs(x - 11.5) / 5), "b"]);
      for (let x = 7; x < 17; x += 1) details.push([x, 5, "c"]);
      break;
    case "screen":
      fillRect(2, 3, 20, 14);
      fillRect(10, 17, 4, 3);
      fillRect(6, 20, 12, 2);
      for (let y = 5; y < 15; y += 1) for (let x = 4; x < 20; x += 1) details.push([x, y, "g"]);
      for (const [x, y, w] of [[6, 7, 8], [6, 10, 11], [6, 13, 6]]) for (let i = 0; i < w; i += 1) details.push([x + i, y, "c"]);
      break;
    case "lens":
      fillEllipse(11.5, 9, 8, 8);
      fillRect(10, 17, 4, 4);
      fillRect(6, 20, 12, 2);
      for (let y = 3; y < 16; y += 1) for (let x = 5; x < 19; x += 1) if ((x - 11.5) ** 2 + (y - 9) ** 2 < 30) details.push([x, y, "g"]);
      details.push([9, 6, "c"], [8, 7, "c"], [10, 5, "c"]);
      break;
    case "prism":
      for (let y = 2; y < 21; y += 1) {
        const half = Math.floor((y - 2) * 0.55);
        fillRect(12 - half, y, half * 2 + 1, 1);
      }
      for (let y = 6; y < 20; y += 1) details.push([12, y, "b"]);
      for (let y = 8; y < 18; y += 1) details.push([12 - Math.floor((y - 2) * 0.3), y, "c"]);
      break;
    case "gem":
      fillRect(6, 4, 12, 4);
      for (let y = 8; y < 21; y += 1) {
        const half = Math.max(0, 9 - Math.floor((y - 8) * 0.75));
        fillRect(12 - half, y, half * 2, 1);
      }
      for (let x = 4; x < 20; x += 1) details.push([x, 8, "b"]);
      details.push([8, 5, "c"], [9, 5, "c"], [10, 6, "c"], [8, 10, "c"], [9, 12, "c"]);
      for (let y = 9; y < 19; y += 1) details.push([12 + Math.floor((y - 9) / 4), y, "b"]);
      break;
    case "gear":
      fillEllipse(11.5, 11.5, 7, 7);
      for (let a = 0; a < 8; a += 1) {
        const angle = (a / 8) * Math.PI * 2;
        fillRect(Math.round(11.5 + Math.cos(angle) * 8.5) - 1, Math.round(11.5 + Math.sin(angle) * 8.5) - 1, 3, 3);
      }
      for (let y = 9; y < 15; y += 1) for (let x = 9; x < 15; x += 1) if ((x - 11.5) ** 2 + (y - 11.5) ** 2 < 7) cells.delete(`${x},${y}`);
      details.push([7, 8, "c"], [8, 7, "c"], [9, 6, "c"]);
      break;
    case "arch":
      fillRect(3, 8, 6, 13);
      fillRect(15, 8, 6, 13);
      fillEllipse(12, 9, 9, 6);
      for (let y = 6; y < 21; y += 1) for (let x = 9; x < 15; x += 1) if (y > 9 || (x - 12) ** 2 + ((y - 10) * 1.3) ** 2 < 9) cells.delete(`${x},${y}`);
      fillRect(2, 19, 8, 2);
      fillRect(14, 19, 8, 2);
      details.push([5, 10, "c"], [5, 11, "c"], [5, 12, "c"]);
      break;
    case "pyramid":
      for (let step = 0; step < 4; step += 1) fillRect(2 + step * 3, 17 - step * 4, 20 - step * 6, 4);
      fillRect(11, 2, 2, 3);
      for (let step = 1; step < 4; step += 1) for (let x = 2 + step * 3; x < 22 - step * 3; x += 1) details.push([x, 17 - step * 4 + 3, "b"]);
      break;
    case "knot":
      fillEllipse(11.5, 11.5, 9, 7.5);
      for (let y = 0; y < 24; y += 1) for (let x = 0; x < 24; x += 1) if (((x - 11.5) / 4) ** 2 + ((y - 11.5) / 3) ** 2 < 1) cells.delete(`${x},${y}`);
      for (let i = 0; i < 6; i += 1) details.push([4 + i, 16 - i, "b"], [5 + i, 16 - i, "c"]);
      break;
    case "crystals":
      for (const [cx, top, half] of [[7, 8, 3], [12, 2, 3], [17, 6, 3]]) for (let y = top; y < 21; y += 1) {
        const width = y - top < half * 2 ? Math.floor((y - top) / 2) : half;
        fillRect(cx - width, y, width * 2 + 1, 1);
      }
      for (let y = 6; y < 20; y += 1) details.push([12, y, "c"]);
      for (let y = 12; y < 20; y += 1) details.push([7, y, "b"], [17, y, "b"]);
      break;
    case "twist":
      for (let i = 0; i < 6; i += 1) {
        const w = 14 - i * 1.4;
        const off = i % 2 ? 1 : -1;
        fillRect(Math.round(12 - w / 2 + off), 18 - i * 3, Math.round(w), 3);
      }
      for (let i = 1; i < 6; i += 1) for (let x = 6; x < 18; x += 1) if (cells.has(`${x},${18 - i * 3 + 2}`)) details.push([x, 18 - i * 3 + 2, "b"]);
      break;
    default:
      fillRect(4, 4, 16, 16);
  }
  return { cells, details };
}
const SHAPE_CACHE = new Map();
function cachedShape(shape) {
  if (!SHAPE_CACHE.has(shape)) SHAPE_CACHE.set(shape, shapeCells(shape));
  return SHAPE_CACHE.get(shape);
}

// Paints a part: fill, a light top-left edge, a dark bottom-right edge, an outline. polished: adds glints.
function paintPart(s, shape, x, y, color, { polished = false, matte = false, keep = null } = {}) {
  const { cells, details } = cachedShape(shape);
  const light = shade(color, 0.38);
  const dark = shade(color, -0.38);
  const has = (cx, cy) => cells.has(`${cx},${cy}`) && (!keep || keep(cx, cy));
  for (const key of cells) {
    const [cx, cy] = key.split(",").map(Number);
    if (keep && !keep(cx, cy)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!has(cx + dx, cy + dy)) s.px(x + cx + dx, y + cy + dy, OUTLINE);
  }
  for (const key of cells) {
    const [cx, cy] = key.split(",").map(Number);
    if (keep && !keep(cx, cy)) continue;
    let c = color;
    if (!has(cx + 1, cy) || !has(cx, cy + 1)) c = dark;
    else if (!matte && (!has(cx - 1, cy) || !has(cx, cy - 1))) c = light;
    s.px(x + cx, y + cy, c);
  }
  for (const [cx, cy, kind] of details) {
    if (!has(cx, cy)) continue;
    const c = kind === "b" ? dark : kind === "c" ? (matte ? color : light) : kind === "g" ? mix(color, "#12162a", 0.55) : OUTLINE;
    s.px(x + cx, y + cy, c);
  }
  if (polished) {
    const glints = [...cells].filter((_, index) => index % 17 === 3).slice(0, 3);
    for (const key of glints) {
      const [cx, cy] = key.split(",").map(Number);
      if (has(cx, cy) && has(cx + 1, cy)) s.px(x + cx, y + cy, "#ffffff");
    }
  }
}

// The rock a task is hidden in: a slate boulder. keep(x, y): which rock cells remain (building knocks them off).
function paintRock(s, x, y, seed, keep = null, base = STATUS_COLOR.TODO) {
  const light = shade(base, 0.25);
  const dark = shade(base, -0.35);
  const inRock = (cx, cy) => {
    const bump = noise(Math.floor(cx / 3), Math.floor(cy / 3), seed) * 2.2;
    return ((cx - 11.5) / (11 + bump * 0.4)) ** 2 + ((cy - 12.5) / (9.5 + bump * 0.5)) ** 2 <= 1 && (!keep || keep(cx, cy));
  };
  for (let cy = 0; cy < 24; cy += 1)
    for (let cx = 0; cx < 24; cx += 1) {
      if (!inRock(cx, cy)) continue;
      let c = base;
      if (!inRock(cx + 1, cy) || !inRock(cx, cy + 1)) c = dark;
      else if (!inRock(cx - 1, cy) || !inRock(cx, cy - 1)) c = light;
      else if (noise(cx, cy, seed + 1) < 0.12) c = dark;
      else if (noise(cx, cy, seed + 2) < 0.08) c = light;
      s.px(x + cx, y + cy, c);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!inRock(cx + dx, cy + dy)) s.px(x + cx + dx, y + cy + dy, OUTLINE);
    }
  // facets
  for (let i = 0; i < 3; i += 1) {
    const fx = 5 + Math.floor(noise(i, seed, 3) * 12);
    const fy = 6 + Math.floor(noise(seed, i, 4) * 10);
    for (let k = 0; k < 4; k += 1) if (inRock(fx + k, fy + (k >> 1))) s.px(x + fx + k, y + fy + (k >> 1), dark);
  }
}

function paintCheck(s, x, y, color = "#BBF7D0") {
  box(s, x, y, 9, 9, "#0F1419");
  for (const [dx, dy] of [[2, 4], [3, 5], [4, 6], [5, 5], [6, 4], [6, 3], [7, 2]]) s.px(x + dx, y + dy, color);
}
function paintCross(s, x, y, color = "#F87171") {
  box(s, x, y, 9, 9, "#0F1419");
  for (let i = 2; i < 7; i += 1) {
    s.px(x + i, y + i, color);
    s.px(x + 8 - i, y + i, color);
  }
}

// lot: { taskId, status (display status, BUILDING included), kind, schemaChange, progress 0-1, seam 0-1,
//        highlight, landing (verified, waiting to land), finding (QA found something) }
export function paintLot(s, x, y, lot, t = 0, biome = BIOMES.neon) {
  const status = lot.status ?? "TODO";
  const shape = lot.shape ?? shapeFor({ id: lot.taskId, kind: lot.kind, schemaChange: lot.schemaChange });
  const seed = hashString(lot.taskId ?? "T000");
  const color = STATUS_COLOR[status] ?? STATUS_COLOR.TODO;
  // the pad
  const padFill = lot.highlight ? shade(biome.lot, 0.12) : biome.lot;
  box(s, x + 3, y + 3, 42, 42, padFill, lot.highlight ? "#fff1a8" : OUTLINE);
  hline(s, x + 4, y + 4, 40, shade(padFill, 0.15));
  for (const [cx, cy] of [[x + 5, y + 5], [x + 42, y + 5], [x + 5, y + 42], [x + 42, y + 42]]) s.px(cx, cy, shade(padFill, -0.3));
  // a strip of status colour along the bottom edge, so a lot reads from afar
  hline(s, x + 4, y + 43, 40, color);
  const px = x + 12;
  const py = y + 6;
  // the part, by status
  if (status === "TODO") paintRock(s, px, py, seed);
  else if (status === "BUILDING") {
    const progress = Math.max(0, Math.min(1, lot.progress ?? 0.3));
    paintPart(s, shape, px, py, color, { matte: true });
    paintRock(s, px, py, seed, (cx, cy) => noise(cx >> 1, cy >> 1, seed + 9) * 0.85 + 0.15 > progress);
    // scaffold poles either side
    for (const sx of [x + 7, x + 38]) {
      vline(s, sx, y + 8, 26, "#a8703a");
      vline(s, sx + 1, y + 8, 26, "#5a341a");
    }
    for (let yy = y + 12; yy < y + 32; yy += 8) hline(s, x + 7, yy, 33, withAlpha("#a8703a", 0.8));
  } else if (status === "REVIEW") paintPart(s, shape, px, py, color, { matte: true });
  else if (status === "REWORK") {
    paintPart(s, shape, px, py, color, { matte: true });
    const { cells } = cachedShape(shape);
    const strength = 1 - Math.max(0, Math.min(1, lot.progress ?? 0));
    if (strength > 0.05) {
      let sy = 6 + (seed % 5);
      for (let sx = 2; sx < 22; sx += 1) {
        sy += noise(sx, seed, 7) < 0.5 ? -1 : 1;
        sy = Math.max(4, Math.min(19, sy));
        if (cells.has(`${sx},${sy}`)) s.px(px + sx, py + sy, withAlpha("#FFD0C4", 0.35 + 0.65 * strength));
      }
    }
  } else if (status === "QA" || status === "DONE") {
    paintPart(s, shape, px, py, color, { polished: true });
    paintCheck(s, x + 35, y + 4, status === "DONE" ? "#BBF7D0" : "#DDD6FE");
  } else if (status === "BLOCKED") {
    paintPart(s, shape, px, py, color, { matte: true });
    paintRock(s, px, py, seed, (cx, cy) => noise(cx >> 1, cy >> 1, seed + 9) > 0.55, mix(STATUS_COLOR.TODO, STATUS_COLOR.BLOCKED, 0.35));
    // the brace: two crossed bars of red tape
    for (let i = 0; i < 26; i += 1) {
      s.rect(px - 1 + i, py + 1 + Math.floor(i * 0.8), 2, 2, i % 6 < 3 ? "#EF4444" : "#f6e6c8");
      s.rect(px + 24 - i, py + 1 + Math.floor(i * 0.8), 2, 2, i % 6 < 3 ? "#EF4444" : "#f6e6c8");
    }
  }
  // the plaque with the task ID
  const id = lot.taskId ?? "";
  const tw = textWidth(id, "3x5");
  box(s, x + 24 - Math.ceil(tw / 2) - 2, y + 33, tw + 4, 8, "#2b2b36");
  text(s, id, x + 24 - Math.ceil(tw / 2), y + 34, lot.highlight ? "#fff1a8" : "#f6e6c8", { font: "3x5" });
  // progress bar while a step runs
  if (lot.inFlight && lot.progress > 0.02 && status !== "TODO") {
    s.rect(x + 6, y + 30, 36, 2, OUTLINE);
    s.rect(x + 6, y + 30, Math.round(36 * Math.max(0, Math.min(1, lot.progress))), 2, color);
  }
  if (lot.landing) paintPointer(s, x + 20, y - 8 + Math.round(Math.sin(t * 4)), "#DDD6FE");
  if (lot.finding) paintPointer(s, x + 20, y - 8 + Math.round(Math.sin(t * 4 + 1)), "#F87171");
  if (lot.crossAt != null && t - lot.crossAt < 2.6) paintCross(s, x + 35, y + 4);
}

// A floating pointer (a task waiting to land, or a QA finding).
function paintPointer(s, x, y, color) {
  for (let i = 0; i < 5; i += 1) hline(s, x + i, y + i, 9 - i * 2, i === 4 ? OUTLINE : color);
  hline(s, x - 1, y - 1, 11, OUTLINE);
  for (let i = 0; i < 5; i += 1) {
    s.px(x - 1 + i, y + i, OUTLINE);
    s.px(x + 9 - i, y + i, OUTLINE);
  }
}

// ---------------------------------------------------------------- the big build (one monument per project)

const MONUMENT_PALETTE = {
  k: OUTLINE, r: "#c8402e", R: "#8a2a20", w: "#f6e6c8", W: "#d6bf98", d: "#7a4a26", g: "#9fd3f0", l: "#ffe07a",
  y: "#ffcf4d", s: "#8f877d", S: "#b9b2a8", c: "#6ff0dc", m: "#aab1ba", M: "#6b7079", b: "#e8e4dc", B: "#b8b2a6",
  p: "#2f5fb3", P: "#3d7bd9", t: "#2b2b36", o: "#ff9a1a", O: "#cc6a00", v: "#8b55c9", e: "#e2443f",
};
const MONUMENT_ART = {
  hut: [
    "..........kk..........",
    ".........krrk.........",
    "........krrrrk........",
    ".......krrrrrRk.......",
    "......krrrrrrRRk......",
    ".....krrrrrrrrRRk.....",
    "....krrrrrrrrrrRRk....",
    "...kkkkkkkkkkkkkkkkk..",
    "....kwwwwwwwwwwwwWk...",
    "....kwkkkwwwwwkkkWk...",
    "....kwkllwwwwwkddWk...",
    "....kwkllwwwwwkddWk...",
    "....kwwwwwwwwwkdyWk...",
    "....kwwwwwwwwwkddWk...",
    "...kkkkkkkkkkkkkkkkk..",
    "...ksssssssssssssssk..",
    "...kkkkkkkkkkkkkkkkk..",
  ],
  house: [
    "......................kkkk......",
    "......................kMMk......",
    "...............kk.....kMMk......",
    "..............krrk....kMMk......",
    ".............krrrrk...kMMk......",
    "............krrrrrrk..kMMk......",
    "...........krrrrrrrRk.kMMk......",
    "..........krrrrrrrrRRkkMMk......",
    ".........krrrrrrrrrrRRkMMk......",
    "........krrrrrrrrrrrrRRkkk......",
    ".......krrrrrrrrrrrrrrRRk.......",
    "......krrrrrrrrrrrrrrrrRRk......",
    ".....krrrrrrrrrrrrrrrrrrRRk.....",
    "....kkkkkkkkkkkkkkkkkkkkkkkk....",
    ".....kwwwwwwwwwwwwwwwwwwWWk.....",
    ".....kwkkkkwwwwwwwwwkkkkWWk.....",
    ".....kwkllkwwwkkkkwwkllkWWk.....",
    ".....kwkllkwwwkddkwwkllkWWk.....",
    ".....kwkkkkwwwkddkwwkkkkWWk.....",
    ".....kwwwwwwwwkddkwwwwwwWWk.....",
    ".....kwwwwwwwwkdykwwwwwwWWk.....",
    ".....kwwwwwwwwkddkwwwwwwWWk.....",
    ".....kwwwwwwwwkddkwwwwwwWWk.....",
    "...kkkkkkkkkkkkkkkkkkkkkkkkkk...",
    "...kssssssssssssssssssssssssk...",
    "...kkkkkkkkkkkkkkkkkkkkkkkkkk...",
  ],
  rover: [
    ".........kkkk.............kkkkkkk.......",
    "........kcllck...........kmmmmmmmk......",
    "........kcllck..........kmgggggggmk.....",
    ".........kkkk...........kmgggggggmk.....",
    "..........kMk............kmmmmmmmk......",
    "..........kMk.............kkkMkkk.......",
    "..........kMk...............kMk.........",
    "..kkkkkkkkkMkkkkkkkkkkkkkkkkkMkkkkkkk...",
    "..kpPpPpPpPpPpPpPpPpPpPpPpPpPpPpPpPpk...",
    "..kPpPpPpPpPpPpPpPpPpPpPpPpPpPpPpPpPk...",
    "..kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk...",
    "...kbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbBk....",
    "...kbbllbbbbbbbbbbbbbbbbbbbkkkkkkbBk....",
    "...kbbllbbbbbooooooooobbbbbkggggkbBk....",
    "...kbbbbbbbbbOOOOOOOOObbbbbkggggkbBk....",
    "...kbbbbbbbbbbbbbbbbbbbbbbbkkkkkkbBk....",
    "...kBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBk....",
    "...kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk....",
    ".....kMk.........kMk.........kMk........",
    "...kkkkkkk.....kkkkkkk.....kkkkkkk......",
    "..kttttttk....ktttttttk...kttttttttk....",
    "..kttmmmttk...kttmmmttk...kttmmmmttk....",
    "..kttmmmttk...kttmmmttk...kttmmmmttk....",
    "..kttttttk....ktttttttk...kttttttttk....",
    "...kkkkkkk.....kkkkkkk.....kkkkkkk......",
  ],
  rocket: [
    "..........kk..........",
    ".........kook.........",
    "........keeeek........",
    "........keeeek........",
    ".......keeeeeek.......",
    ".......kkkkkkkk.......",
    ".......kbbbbbBk.......",
    "......kbbbbbbbBk......",
    "......kbbkkkbbBk......",
    "......kbkgggkbBk......",
    "......kbkgclkbBk......",
    "......kbkgggkbBk......",
    "......kbbkkkbbBk......",
    "......kbbbbbbbBk......",
    "......kpppppppPk......",
    "......kbbbbbbbBk......",
    "......kbbkkkbbBk......",
    "......kbkgggkbBk......",
    "......kbkglgkbBk......",
    "......kbkgggkbBk......",
    "......kbbkkkbbBk......",
    "......kbbbbbbbBk......",
    "......kpppppppPk......",
    "......kbbbbbbbBk......",
    "......kbbbbbbbBk......",
    "......kbbbbbbbBk......",
    ".....kkbbbbbbbBkk.....",
    "....kekbbbbbbbBkek....",
    "...keekbbbbbbbBkeek...",
    "..keeekbbbbbbbBkeeek..",
    "..keeekbbbbbbbBkeeek..",
    "..keeekkkkkkkkkkeeek..",
    "..kkkkkMMMMMMMMkkkkk..",
    "......kMMMMMMMMk......",
    ".......kkkkkkkk.......",
    "......kyyyyyyyyk......",
    ".......kyooooyk.......",
    "........kyooyk........",
    ".........kyyk.........",
  ],
  robot: [
    "...........kk..........",
    "..........kllk.........",
    "...........kk..........",
    "...........kk..........",
    "......kkkkkkkkkkkk.....",
    ".....kmmmmmmmmmmmmk....",
    ".....kmkkkkkkkkkkmk....",
    ".....kmkcckkkkcckmk....",
    ".....kmkcckkkkcckmk....",
    ".....kmkkkkkkkkkkmk....",
    ".....kmmmkkkkkkmmmk....",
    ".....kMMMMMMMMMMMMk....",
    "......kkkkkMMkkkkk.....",
    "..kkkkkkkkkkkkkkkkkkk..",
    ".kooookooooooooookooook",
    ".kooookoyyyyyyyookooook",
    ".kooookoylllllyookooook",
    ".kooookoyyyyyyyookooook",
    ".kooookoooooooookooook.",
    ".kOOOOkoooooooookOOOOk.",
    ".kmmmmkoovvvvvookmmmmk.",
    ".kmmmmkOOOOOOOOOkmmmmk.",
    ".kmmmmkkkkkkkkkkkmmmmk.",
    ".kMMMk.kMMMMMMMk.kMMMk.",
    ".kkkkk.kkkkkkkkk.kkkkk.",
    ".......kooook.kooook...",
    ".......kooook.kooook...",
    ".......kOOOOk.kOOOOk...",
    ".......kooook.kooook...",
    ".......kooook.kooook...",
    "......kkkkkkk.kkkkkkk..",
    "......kMMMMMk.kMMMMMk..",
    "......kkkkkkk.kkkkkkk..",
  ],
};

export const MONUMENTS = Object.fromEntries(
  Object.entries(MONUMENT_ART).map(([kind, art]) => {
    const w = Math.max(...art.map((row) => row.length));
    const detail = art.map((row) => row.padEnd(w, "."));
    return [kind, { w, h: detail.length, palette: MONUMENT_PALETTE, detail, mask: detail.map((row) => row.replace(/[^.]/g, "#")) }];
  }),
);
export const MONUMENT_SCALE = 2;

// Picks the big build from how many tasks the plan has (or ?build=).
export function monumentFor(taskCount, override = null) {
  if (override && MONUMENTS[override]) return override;
  if (taskCount <= 5) return "hut";
  if (taskCount <= 12) return "house";
  if (taskCount <= 24) return "rover";
  if (taskCount <= 40) return "rocket";
  return "robot";
}

// The mask's filled pixels in build order: bottom row first, left to right.
const ORDER_CACHE = new Map();
export function monumentOrder(kind) {
  if (ORDER_CACHE.has(kind)) return ORDER_CACHE.get(kind);
  const { mask, h } = MONUMENTS[kind];
  const order = [];
  for (let y = h - 1; y >= 0; y -= 1) for (let x = 0; x < mask[y].length; x += 1) if (mask[y][x] === "#") order.push([x, y]);
  ORDER_CACHE.set(kind, order);
  return order;
}

// segments: [{ from, to, status, progress }] over the build order; every pixel outside them is blueprint.
export function paintMonument(s, kind, x, y, segments = [], t = 0, { scale = MONUMENT_SCALE } = {}) {
  const monument = MONUMENTS[kind];
  const order = monumentOrder(kind);
  const statusAt = new Array(order.length).fill(null);
  const progressAt = new Array(order.length).fill(0);
  for (const segment of segments) for (let i = segment.from; i < Math.min(segment.to, order.length); i += 1) {
    statusAt[i] = segment.status;
    progressAt[i] = segment.progress ?? 0;
  }
  const inMask = (mx, my) => monument.mask[my]?.[mx] === "#";
  const bare = (c) => mix(c, "#8f96a3", 0.72);
  order.forEach(([mx, my], index) => {
    const ch = monument.detail[my][mx];
    const full = monument.palette[ch] ?? "#ff00ff";
    const status = statusAt[index] ?? "TODO";
    const edge = ch === "k" || !inMask(mx + 1, my) || !inMask(mx - 1, my) || !inMask(mx, my + 1) || !inMask(mx, my - 1);
    let color = null;
    if (status === "TODO") {
      if (edge) color = (mx + my) % 3 === 0 ? null : "#6ff0dc";
      else color = (mx + my) % 2 === 0 ? "#24406e" : null;
    } else if (status === "BUILDING") {
      if (mx % 3 === 0 || my % 4 === 0) color = (mx + my) % 2 ? "#a8703a" : "#5a341a";
      else color = noise(mx, my, 5) < progressAt[index] ? full : (mx + my) % 2 === 0 ? "#24406e" : null;
    } else if (status === "REVIEW") color = ch === "k" ? OUTLINE : bare(full);
    else if (status === "REWORK") color = ch === "k" ? OUTLINE : (mx - my + 40) % 7 === 0 ? "#F87171" : bare(full);
    else if (status === "QA") color = (mx + my + Math.floor(t * 6)) % 9 === 0 && ch !== "k" ? mix(full, "#A78BFA", 0.6) : mix(full, "#A78BFA", 0.15);
    else if (status === "DONE") {
      color = full;
      if (ch === "l") color = Math.floor(t * 2 + mx * 0.7 + my) % 3 === 0 ? "#fff6cf" : "#ffe07a";
    } else if (status === "BLOCKED") color = ((mx + my) >> 1) % 3 === 0 ? "#EF4444" : ch === "k" ? OUTLINE : bare(full);
    if (color) s.rect(x + mx * scale, y + my * scale, scale, scale, color);
  });
}

// ---------------------------------------------------------------- effects

// kind: spark | beam | smoke | bang | scan | ping | dust. x, y: the effect's anchor (feet for a beam).
export function paintFx(s, kind, x, y, t, color = "#fff1a8") {
  switch (kind) {
    case "spark": {
      const phase = (t * 6) % 1;
      for (let i = 0; i < 5; i += 1) {
        const a = noise(i, Math.floor(t * 6), 3) * Math.PI * 2;
        const r = 2 + phase * 6;
        s.px(x + Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r) - Math.round(phase * 2), i % 2 ? "#ffffff" : color);
      }
      break;
    }
    case "beam": {
      // a column of light: t from 0 (just cast) to 1 (gone)
      const fade = Math.max(0, 1 - Math.abs(t - 0.5) * 2);
      const height = 90;
      for (let yy = 0; yy < height; yy += 1) {
        const a = fade * (0.25 + 0.5 * (yy / height));
        s.rect(x - 6, y - height + yy, 12, 1, withAlpha(color, a * 0.6));
        s.rect(x - 2, y - height + yy, 4, 1, withAlpha("#ffffff", a * 0.8));
      }
      for (let i = 0; i < 6; i += 1) s.px(x - 6 + Math.floor(noise(i, 9, Math.floor(t * 20)) * 12), y - Math.floor(noise(9, i, Math.floor(t * 20)) * height), withAlpha("#ffffff", fade));
      break;
    }
    case "smoke":
      for (let i = 0; i < 3; i += 1) {
        const p = (t * 0.6 + i / 3) % 1;
        const r = 1 + Math.floor(p * 3);
        s.rect(x - r + Math.round(Math.sin(p * 6 + i) * 2), y - 2 - Math.floor(p * 14), r * 2, r * 2, withAlpha("#b9a7d9", 0.7 * (1 - p)));
      }
      break;
    case "bang":
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        for (let r = 4; r < 8; r += 1) s.px(x + Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r), i % 2 ? color : "#ffffff");
      }
      break;
    case "scan": {
      const sweep = Math.floor(((Math.sin(t * 3) + 1) / 2) * 22);
      s.rect(x, y + sweep, 26, 1, withAlpha(color, 0.9));
      s.rect(x, y + sweep - 1, 26, 1, withAlpha(color, 0.35));
      s.rect(x, y + sweep + 1, 26, 1, withAlpha(color, 0.35));
      break;
    }
    case "ping": {
      const r = 3 + Math.floor((t % 1) * 8);
      for (let a = 0; a < 24; a += 1) s.px(x + Math.round(Math.cos((a / 24) * Math.PI * 2) * r), y + Math.round(Math.sin((a / 24) * Math.PI * 2) * r), withAlpha(color, 1 - (t % 1)));
      break;
    }
    case "dust":
      for (let i = 0; i < 4; i += 1) s.px(x - 6 + i * 4, y - Math.floor((t * 8) % 3), withAlpha("#d6bf98", 0.6));
      break;
    default:
  }
}

// ---------------------------------------------------------------- talk, tags, alerts, boxes

// A speech bubble whose tail points at (x, y). Returns { x, y, w, h } of the box.
export function paintBubble(s, x, y, str, border = "#fff1a8", { maxWidth = 150 } = {}) {
  const lines = wrapText(str, "5x7", maxWidth).slice(0, 3);
  const w = Math.max(...lines.map((line) => textWidth(line))) + 8;
  const h = lines.length * 10 + 5;
  const bx = Math.round(x - w / 2);
  const by = y - h - 4;
  box(s, bx, by, w, h, "#fff6e4", OUTLINE);
  hline(s, bx + 1, by + h - 2, w - 2, mix("#fff6e4", border, 0.35));
  s.rect(bx + 1, by + 1, 2, h - 3, border);
  for (let i = 0; i < 4; i += 1) {
    hline(s, x - 3 + i, by + h - 1 + i, 7 - i * 2, i === 3 ? OUTLINE : "#fff6e4");
    s.px(x - 4 + i, by + h - 1 + i, OUTLINE);
    s.px(x + 4 - i, by + h - 1 + i, OUTLINE);
  }
  lines.forEach((line, index) => text(s, line, bx + 5, by + 3 + index * 10, OUTLINE));
  return { x: bx, y: by, w, h: h + 4 };
}

export function paintTag(s, cx, y, label, color) {
  const tw = textWidth(label, "3x5");
  box(s, cx - Math.ceil(tw / 2) - 2, y, tw + 4, 8, "#16121f", null);
  hline(s, cx - Math.ceil(tw / 2) - 2, y + 7, tw + 4, color);
  text(s, label, cx - Math.ceil(tw / 2), y + 1, color, { font: "3x5" });
}

// The "!" that hangs over whoever has something waiting for the owner.
export function paintAlert(s, cx, y, t = 0) {
  const bob = Math.round(Math.sin(t * 5));
  box(s, cx - 4, y + bob, 9, 11, "#ffcf4d");
  s.rect(cx, y + 2 + bob, 1, 5, OUTLINE);
  s.px(cx, y + 8 + bob, OUTLINE);
}

// A window frame for the dialogue box and the map views.
export function paintPanel(s, x, y, w, h, { fill = "#16121f", border = "#f6e6c8", accent = null } = {}) {
  s.rect(x + 1, y + 1, w - 2, h - 2, fill);
  hline(s, x + 2, y, w - 4, border);
  hline(s, x + 2, y + h - 1, w - 4, border);
  vline(s, x, y + 2, h - 4, border);
  vline(s, x + w - 1, y + 2, h - 4, border);
  s.px(x + 1, y + 1, border);
  s.px(x + w - 2, y + 1, border);
  s.px(x + 1, y + h - 2, border);
  s.px(x + w - 2, y + h - 2, border);
  if (accent) hline(s, x + 3, y + 2, w - 6, accent);
}

// ---------------------------------------------------------------- the whole world: the still base layer

const rectsOverlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// Ground, roads, yard plots, lane labels and wave numbers: everything that changes only when the map is rebuilt.
export function paintWorldBase(s, world) {
  const biome = BIOMES[world.biome] ?? BIOMES.meadow;
  const busy = [...world.things.map((t) => ({ x: t.x - 4, y: t.y - 4, w: t.w + 8, h: t.h + 8 })), ...world.roads, ...world.yards.map((y) => y.rect)];
  for (let ty = 0; ty < world.tilesH; ty += 1)
    for (let tx = 0; tx < world.tilesW; tx += 1) {
      const tile = { x: tx * 16, y: ty * 16, w: 16, h: 16 };
      paintGround(s, biome, tx, ty, world.seed, { deco: !busy.some((r) => rectsOverlap(r, tile)) });
    }
  for (let tx = 0; tx < world.tilesW; tx += 1) {
    s.rect(tx * 16, 0, 16, 16, biome.ground[2]);
    s.rect(tx * 16, world.h - 16, 16, 16, biome.ground[2]);
  }
  for (let ty = 0; ty < world.tilesH; ty += 1) {
    s.rect(0, ty * 16, 16, 16, biome.ground[2]);
    s.rect(world.w - 16, ty * 16, 16, 16, biome.ground[2]);
  }
  for (const road of world.roads) paintRoad(s, biome, road.x, road.y, road.w, road.h, world.seed);
  for (const yard of world.yards) paintYardBase(s, yard, biome);
}

function paintYardBase(s, yard, biome) {
  const { x, y, w, h } = yard.rect;
  const [laneA, laneB, path] = biome.yard;
  const staked = yard.staked || yard.stage === "draft";
  if (!yard.staked) {
    s.rect(x, y, w, h, path);
    for (let yy = y; yy < y + h; yy += 1) for (let xx = x; xx < x + w; xx += 1) if (noise(xx, yy, 77) < 0.05) s.px(xx, yy, shade(path, -0.08));
    yard.lanes.forEach((lane, index) => {
      s.rect(x + 4, lane.y + 4, w - 8, lane.h, index % 2 ? laneB : laneA);
    });
    for (let wave = 1; wave <= (yard.waves ?? 0); wave += 1) {
      const label = `WAVE ${wave}`;
      const cx = x + 48 + (wave - 1) * 64 + 24;
      text(s, label, cx - Math.ceil(textWidth(label, "3x5") / 2), y + 42, mix(biome.ink, path, 0.35), { font: "3x5" });
    }
    for (const lane of yard.lanes) {
      const label = lane.id ? `${lane.id} ${lane.title}` : lane.title;
      text(s, label, x + 34, lane.y - 2, biome.ink, { maxWidth: w - 40, maxLines: 1, shadow: shade(path, -0.45) });
    }
  } else {
    for (let yy = y + 8; yy < y + h - 8; yy += 1) for (let xx = x + 8; xx < x + w - 8; xx += 1) if ((xx + yy) % 4 === 0 && noise(xx, yy, 3) < 0.5) s.px(xx, yy, shade(biome.ground[0], 0.06));
    text(s, "NO TASKS YET", x + w / 2 - Math.ceil(textWidth("NO TASKS YET", "3x5") / 2), y + h / 2 + 8, mix(biome.ink, biome.ground[0], 0.3), { font: "3x5" });
  }
  const rope = staked ? "#d6bf98" : "#a8703a";
  for (let xx = x; xx < x + w; xx += 1) {
    if (staked && Math.floor(xx / 3) % 2) continue;
    if (!staked && xx > x + 4 && xx < x + 60) continue;
    s.px(xx, y, rope);
    s.px(xx, y + h - 1, rope);
    if (!staked) {
      s.px(xx, y + 1, shade(rope, -0.4));
      s.px(xx, y + h, shade(rope, -0.4));
    }
  }
  for (let yy = y; yy < y + h; yy += 1) {
    if (staked && Math.floor(yy / 3) % 2) continue;
    s.px(x, yy, rope);
    s.px(x + w - 1, yy, rope);
  }
  const step = staked ? 48 : 16;
  for (let xx = x; xx <= x + w - 2; xx += step) for (const yy of [y, y + h - 4]) {
    if (!staked && yy === y && xx > x + 4 && xx < x + 60) continue;
    s.rect(xx, yy - 3, 3, 6, OUTLINE);
    s.px(xx + 1, yy - 2, staked ? WOOD[2] : WOOD[0]);
  }
}

// ---------------------------------------------------------------- the whole world: what moves (drawables)

// A drawable: { key, x, y, w, h, sortY, layer, paint(s) } where paint draws at (0, 0). `key` names the picture, so
// the browser can keep it as an image and draw it again; key null means "paint straight onto the frame".
const FRAME_RATE = 4;
const LOT_SIZE = 48;

export function sceneDrawables(world, scene, t) {
  const biome = BIOMES[world.biome] ?? BIOMES.meadow;
  const out = [];
  const reduced = Boolean(scene.reducedMotion);
  const tf = (frames) => (reduced ? 0 : Math.floor(t * FRAME_RATE) % frames);
  for (const thing of world.things) {
    const override = scene.things?.get(thing.id) ?? {};
    const state = override.state ?? thing.state;
    const animated = ["gate", "stand", "works", "vault", "checkpoint"].includes(thing.kind);
    const f = animated ? tf(8) : 0;
    const extra = { ...thing.extra, ink: biome.ink };
    out.push({
      key: `thing:${thing.id}:${JSON.stringify(state)}:${JSON.stringify(thing.extra)}:${f}`,
      x: thing.x,
      y: thing.y - 16,
      w: thing.w,
      h: thing.h + 16,
      sortY: thing.y + (thing.solids?.[0] ? thing.solids[0].y + thing.solids[0].h : thing.h) - 2,
      layer: thing.kind === "pad" || thing.kind === "lanesign" ? 0 : 1,
      paint: (s) => paintThing(s, thing.kind, 0, 16, state, f / FRAME_RATE, extra),
    });
  }
  if (world.monument) {
    const segments = scene.monumentSegments ?? [];
    const f = tf(12);
    const m = world.monument;
    out.push({ key: `monument:${m.kind}:${JSON.stringify(segments.map((sg) => [sg.from, sg.status, Math.round((sg.progress ?? 0) * 8)]))}:${f}`, x: m.x, y: m.y, w: m.w, h: m.h, sortY: m.y + 1, layer: 0.5, paint: (s) => paintMonument(s, m.kind, 0, 0, segments, f / FRAME_RATE) });
  }
  for (const yard of world.yards)
    for (const lot of yard.lots) {
      const look = { taskId: lot.taskId, ...(scene.lots?.get(lot.taskId) ?? {}) };
      look.highlight = scene.highlightTaskId === lot.taskId;
      const crossing = look.crossAt != null && t - look.crossAt < 2.6;
      const moving = look.landing || look.finding;
      const f = moving ? tf(8) : 0;
      const progressStep = Math.round((look.progress ?? 0) * 12);
      const key = `lot:${lot.taskId}:${look.status}:${look.kind}:${progressStep}:${look.highlight ? 1 : 0}:${look.landing ? 1 : 0}:${look.finding ? 1 : 0}:${look.inFlight ? 1 : 0}:${crossing ? 1 : 0}:${f}`;
      out.push({ key, x: lot.x, y: lot.y - 12, w: LOT_SIZE, h: LOT_SIZE + 12, sortY: lot.y + 30, layer: 0.6, paint: (s) => paintLot(s, 0, 12, { ...look, progress: progressStep / 12, crossAt: crossing ? 0 : null }, f / FRAME_RATE, biome) });
    }
  for (const [index, line] of (scene.edges ?? []).entries()) out.push({ key: null, sortY: -1, layer: 0.55, paint: (s) => paintEdge(s, line, index, t) });
  for (const actor of scene.actors ?? []) {
    const robot = ROBOTS[actor.robot];
    if (!robot) continue;
    const x = Math.round(actor.x - robot.w / 2);
    const y = Math.round(actor.y - robot.h);
    if (actor.beam != null && !reduced) out.push({ key: null, sortY: actor.y + 1, layer: 2, paint: (s) => paintFx(s, "beam", Math.round(actor.x), Math.round(actor.y), actor.beam, robot.color) });
    if (actor.alpha === 0) continue;
    const alpha = actor.alpha == null ? 1 : Math.round(actor.alpha * 4) / 4;
    out.push({ key: `robot:${actor.robot}:${actor.frame}:${actor.flipX ? 1 : 0}:${alpha}`, x, y, w: robot.w, h: robot.h + 1, sortY: actor.y, layer: 1, paint: (s) => {
      if (alpha >= 1) s.rect(2, robot.h - 1, robot.w - 4, 2, withAlpha(OUTLINE, 0.35));
      paintRobot(s, actor.robot, actor.frame, 0, 0, { flipX: actor.flipX, alpha });
    } });
    if (actor.tool && !reduced) out.push({ key: null, sortY: actor.y + 0.5, layer: 1, paint: (s) => paintTool(s, actor, robot, t) });
  }
  if (scene.player) {
    const p = scene.player;
    out.push({ key: `player:${JSON.stringify(p.look)}:${p.dir}:${p.step}`, x: Math.round(p.x - 6), y: Math.round(p.y - 18), w: 12, h: 19, sortY: p.y, layer: 1, paint: (s) => {
      s.rect(1, 17, 10, 2, withAlpha(OUTLINE, 0.35));
      paintPlayer(s, p.look, p.dir, p.step, 0, 0);
    } });
  }
  for (const fx of scene.fx ?? []) if (!reduced) out.push({ key: null, sortY: fx.y + 2, layer: 2, paint: (s) => paintFx(s, fx.kind, fx.x, fx.y, fx.t, fx.color) });
  out.sort((a, b) => a.layer - b.layer || a.sortY - b.sortY);
  // robots, the owner and buildings share one layer, sorted by their feet
  return out;
}

// The small tools drawn beside a working robot: Rade's sparks, Toma's lens glint, Spasa's wrench sparks, Vida's
// staff glow, Sveta's motes. Overlays only; the bodies are the README's.
function paintTool(s, actor, robot, t) {
  const left = Math.round(actor.x - robot.w / 2);
  const top = Math.round(actor.y - robot.h);
  const side = actor.flipX ? robot.w + 1 : -2;
  switch (actor.tool) {
    case "hammer":
      if (Math.floor(t * 2.5) % 2 === 0) paintFx(s, "spark", left + side + (actor.flipX ? 2 : -2), top + 12, t, "#ffcf4d");
      break;
    case "lens":
      if (Math.floor(t * 3) % 3 === 0) {
        s.px(left + (actor.flipX ? robot.w - 2 : 1), top + 3, "#ffffff");
        s.px(left + (actor.flipX ? robot.w - 3 : 2), top + 2, withAlpha("#6ff0dc", 0.8));
      }
      break;
    case "wrench":
      if (Math.floor(t * 4) % 2 === 0) paintFx(s, "spark", left + side, top + 14, t, "#F87171");
      break;
    case "staff":
      for (let i = 0; i < 3; i += 1) s.px(left + (actor.flipX ? robot.w - 2 : 1) + Math.round(Math.sin(t * 4 + i * 2) * 2), top + 6 + Math.round(Math.cos(t * 4 + i * 2) * 2), withAlpha("#a6ef5a", 0.8));
      break;
    case "motes":
      for (let i = 0; i < 4; i += 1) {
        const a = t * 1.5 + (i * Math.PI) / 2;
        s.px(Math.round(actor.x + Math.cos(a) * 11), Math.round(top + 10 + Math.sin(a) * 5), withAlpha("#fff1a8", 0.85));
      }
      break;
    default:
  }
}

// What hangs over everything: name tags, "!" marks, speech bubbles.
export function sceneOverlays(world, scene, t) {
  const out = [];
  for (const actor of scene.actors ?? []) {
    const robot = ROBOTS[actor.robot];
    if (!robot || actor.alpha === 0) continue;
    const top = Math.round(actor.y - robot.h);
    if (actor.name) out.push({ kind: "tag", x: Math.round(actor.x), y: top - 9, label: actor.name.toUpperCase(), color: robot.color });
    if (actor.alert) out.push({ kind: "alert", x: Math.round(actor.x), y: top - (actor.name ? 22 : 13) });
  }
  for (const alert of scene.alerts ?? []) out.push({ kind: "alert", x: alert.x, y: alert.y });
  for (const bubble of scene.bubbles ?? []) out.push({ kind: "bubble", ...bubble });
  return out;
}

export function paintOverlay(s, overlay, t) {
  if (overlay.kind === "tag") paintTag(s, overlay.x, overlay.y, overlay.label, overlay.color);
  else if (overlay.kind === "alert") paintAlert(s, overlay.x, overlay.y, t);
  else if (overlay.kind === "bubble") paintBubble(s, overlay.x, overlay.y, overlay.text, overlay.color);
}

// A thin conveyor line on the ground between two lots: what a task needs (light) or what waits for it (blue).
function paintEdge(s, line, index, t) {
  const color = line.kind === "needs" ? "#E2E8F0" : "#7DD3FC";
  const { from, to } = line;
  const midX = Math.round(from.x + (to.x - from.x) / 2) + (index % 3) * 2;
  let k = 0;
  const dash = (x, y) => {
    k += 1;
    s.px(x, y, Math.floor((k - t * 12) / 3) % 2 === 0 ? color : withAlpha(color, 0.3));
  };
  const step = (a, b) => (a < b ? 1 : -1);
  for (let x = from.x; x !== midX; x += step(from.x, midX)) dash(x, from.y);
  for (let y = from.y; y !== to.y; y += step(from.y, to.y)) dash(midX, y);
  for (let x = midX; x !== to.x; x += step(midX, to.x)) dash(x, to.y);
  box(s, to.x - 2, to.y - 2, 5, 5, color);
}

// Node / export: the whole world, base and everything on it, onto one surface.
export function renderScene(s, world, scene, t = 0) {
  paintWorldBase(s, world);
  for (const d of sceneDrawables(world, scene, t)) d.paint(d.key ? offsetSurface(s, d.x, d.y) : s);
  for (const o of sceneOverlays(world, scene, t)) paintOverlay(s, o, t);
}

// ---------------------------------------------------------------- the views drawn as maps (1 and 2), the HUD, the dialogue

export const VIEW = { w: 480, h: 270 };
const STAGE_COLOR = { draft: "#d6bf98", approved: "#3d7bd9", verified: "#2DD4BF", done: "#4ADE80" };
export const STAGE_LABEL = { draft: "Draft", approved: "Approved", verified: "Verified", done: "Done" };

function progressBar(s, x, y, w, done, total, color = "#4ADE80") {
  box(s, x, y, w, 5, "#2b2b36");
  if (total) s.rect(x + 1, y + 1, Math.round(((w - 2) * done) / total), 3, color);
}

function demoBadge(s, right, y) {
  const label = "DEMO: SIMULATED RUN";
  const w = textWidth(label, "3x5") + 8;
  box(s, right - w, y, w, 11, "#d9a13a", OUTLINE);
  text(s, label, right - w + 4, y + 3, OUTLINE, { font: "3x5" });
}

// View 1, Milestones: the whole world small. info: { statuses: Map(taskId → status), progress: Map(milestoneId →
// { done, total }), dots: [{ x, y, color }], pings: [{ x, y }], player: { x, y }, cursor: yard index, title, t }
export function paintMapView(s, world, info) {
  const t = info.t ?? 0;
  s.rect(0, 0, VIEW.w, VIEW.h, "#12162a");
  for (let y = 0; y < VIEW.h; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < VIEW.w; x += 4) s.px(x, y, "#181c34");
  text(s, "1 MILESTONES", 8, 6, "#fff1a8", { font: "3x5" });
  if (info.title) text(s, info.title, 60, 5, INK, { maxWidth: 300, maxLines: 1 });
  text(s, "ARROWS CHOOSE · ENTER GO THERE · 3 WALK", VIEW.w - 8 - textWidth("ARROWS CHOOSE · ENTER GO THERE · 3 WALK", "3x5"), 6, "#93a1b2", { font: "3x5" });
  if (info.demo) demoBadge(s, VIEW.w - 8, 15);
  const top = 30;
  const k = Math.min((VIEW.w - 16) / world.w, (VIEW.h - top - 24) / world.h);
  const ox = Math.round((VIEW.w - world.w * k) / 2);
  const oy = top + Math.round((VIEW.h - top - 24 - world.h * k) / 2);
  const X = (x) => Math.round(ox + x * k);
  const Y = (y) => Math.round(oy + y * k);
  const biome = BIOMES[world.biome] ?? BIOMES.meadow;
  box(s, X(0), Y(0), Math.round(world.w * k), Math.round(world.h * k), biome.ground[0], "#3a3266");
  for (const road of world.roads) s.rect(X(road.x), Y(road.y), Math.max(1, Math.round(road.w * k)), Math.max(1, Math.round(road.h * k)), biome.road[0]);
  for (const thing of world.things) {
    if (["yardsign", "lanesign", "pad"].includes(thing.kind)) continue;
    const built = !["charter", "works", "vault", "cornerstone"].includes(thing.kind) || thing.state === "built";
    box(s, X(thing.x), Y(thing.y), Math.max(3, Math.round(thing.w * k)), Math.max(3, Math.round(thing.h * k)), built ? "#b9a7d9" : null, built ? OUTLINE : "#d6bf98");
  }
  world.yards.forEach((yard, index) => {
    const { x, y, w, h } = yard.rect;
    const color = STAGE_COLOR[yard.stage] ?? "#d6bf98";
    const rx = X(x);
    const ry = Y(y);
    const rw = Math.round(w * k);
    const rh = Math.round(h * k);
    if (yard.staked || yard.stage === "draft") {
      for (let i = 0; i < rw; i += 2) {
        s.px(rx + i, ry, color);
        s.px(rx + i, ry + rh - 1, color);
      }
      for (let i = 0; i < rh; i += 2) {
        s.px(rx, ry + i, color);
        s.px(rx + rw - 1, ry + i, color);
      }
    } else box(s, rx, ry, rw, rh, mix(color, "#12162a", 0.55), color);
    for (const lot of yard.lots) {
      const status = info.statuses?.get(lot.taskId) ?? "TODO";
      s.rect(X(lot.x), Y(lot.y), Math.max(2, Math.round(LOT_SIZE * k)), Math.max(2, Math.round(LOT_SIZE * k)), STATUS_COLOR[status]);
    }
    const p = info.progress?.get(yard.milestoneId) ?? { done: 0, total: 0 };
    // the milestone's ID and stage on a plate at its top-left corner, the progress under the yard
    const plate = `${yard.milestoneId} ${STAGE_LABEL[yard.stage]?.toUpperCase() ?? ""}`;
    box(s, rx, ry - 9, textWidth(plate, "3x5") + 6, 9, "#16121f", color);
    text(s, plate, rx + 3, ry - 7, color, { font: "3x5" });
    if (p.total) {
      const bw = Math.max(16, Math.min(rw, 60));
      progressBar(s, rx, ry + rh + 2, bw, p.done, p.total);
      text(s, `${p.done}/${p.total}`, rx + bw + 3, ry + rh + 2, INK, { font: "3x5" });
    }
    if (info.cursor === index) {
      const pulse = Math.floor(t * 4) % 2 ? "#fff1a8" : "#ffcf4d";
      box(s, rx - 2, ry - 11, rw + 4, rh + 13, null, pulse);
      const label = `${yard.milestoneId} ${yard.title}${p.total ? `: ${p.done} of ${p.total} built and checked` : ": no tasks yet"}`;
      box(s, 6, VIEW.h - 17, Math.min(VIEW.w - 12, textWidth(label) + 10), 13, "#16121f", "#fff1a8");
      text(s, label, 11, VIEW.h - 14, "#fff1a8", { maxWidth: VIEW.w - 24, maxLines: 1 });
    }
  });
  if (world.monument) {
    const m = world.monument;
    const segments = info.monumentSegments ?? [];
    // the big build, sampled down to the map's scale
    const mk = MONUMENT_SCALE * k;
    const small = { px: (px, py, c) => s.px(X(m.x) + Math.floor(px * mk), Y(m.y) + Math.floor(py * mk), c), rect: (rx, ry, rw, rh, c) => small.px(rx, ry, c) };
    paintMonument(small, m.kind, 0, 0, segments, t, { scale: 1 });
    const all = [...(info.progress?.values() ?? [])].reduce((a, b) => ({ done: a.done + b.done, total: a.total + b.total }), { done: 0, total: 0 });
    text(s, `BIG BUILD ${all.done}/${all.total}`, X(m.x), Y(m.y) + Math.round(MONUMENTS[m.kind].h * mk) + 3, INK, { font: "3x5", shadow: OUTLINE });
  }
  for (const ping of info.pings ?? []) {
    paintFx(s, "ping", X(ping.x), Y(ping.y), t, "#ffcf4d");
    s.rect(X(ping.x) - 1, Y(ping.y) - 1, 3, 3, "#ffcf4d");
  }
  for (const dot of info.dots ?? []) box(s, X(dot.x) - 2, Y(dot.y) - 2, 5, 5, dot.color);
  if (info.player) {
    const blink = Math.floor(t * 3) % 2 ? "#ffffff" : "#fff1a8";
    box(s, X(info.player.x) - 3, Y(info.player.y) - 3, 7, 7, blink);
  }
}

// View 2, Objectives: one yard framed. info: { statuses, robots: [{ taskId, robot, name }], lane cursor, t, title }
export function paintYardView(s, world, yardIndex, info) {
  const t = info.t ?? 0;
  s.rect(0, 0, VIEW.w, VIEW.h, "#12162a");
  const yard = world.yards[yardIndex];
  text(s, "2 OBJECTIVES", 8, 6, "#fff1a8", { font: "3x5" });
  const help = "← → YARD · ENTER GO THERE · 3 WALK";
  text(s, help, VIEW.w - 8 - textWidth(help, "3x5"), 6, "#93a1b2", { font: "3x5" });
  if (info.demo) demoBadge(s, VIEW.w - 8, 15);
  if (!yard) {
    text(s, "No milestones in docs/plan yet.", 20, 40, INK);
    return;
  }
  const color = STAGE_COLOR[yard.stage] ?? "#d6bf98";
  const p = info.progress ?? { done: 0, total: 0 };
  outlinedText(s, `${yard.milestoneId} ${yard.title}`, 8, 18, "#fff6dc", OUTLINE, { maxWidth: 300, maxLines: 1 });
  text(s, `${STAGE_LABEL[yard.stage] ?? ""} · ${yard.mode} mode${p.total ? ` · ${p.done} of ${p.total} built and checked` : ""}`, 8, 30, color);
  if (yard.staked) {
    paintPanel(s, 8, 48, VIEW.w - 16, 60, { border: "#d6bf98" });
    text(s, "No tasks yet. The yard is staked out until its tasks are planned.", 18, 58, INK, { maxWidth: VIEW.w - 40 });
    return;
  }
  const area = { x: 8, y: 52, w: VIEW.w - 16, h: VIEW.h - 60 };
  const labelW = 150;
  const waves = yard.waves ?? 1;
  const laneRows = yard.lanes.reduce((sum, lane) => sum + lane.rows, 0);
  const cellW = Math.max(8, Math.min(40, Math.floor((area.w - labelW - 8) / waves)));
  const cellH = Math.max(6, Math.min(22, Math.floor((area.h - yard.lanes.length * 4) / Math.max(1, laneRows))));
  const sq = Math.max(4, Math.min(cellW, cellH) - 3);
  for (let wave = 1; wave <= waves; wave += 1) text(s, `W${wave}`, area.x + labelW + (wave - 1) * cellW + Math.floor(cellW / 2) - 4, area.y - 8, "#93a1b2", { font: "3x5" });
  let rowY = area.y;
  yard.lanes.forEach((lane, index) => {
    const h = lane.rows * cellH;
    s.rect(area.x, rowY, area.w, h, index % 2 ? "#1a1f38" : "#161b31");
    if (info.cursor === index) box(s, area.x, rowY, area.w, h, null, Math.floor(t * 4) % 2 ? "#fff1a8" : "#ffcf4d");
    const lots = yard.lots.filter((lot) => lot.laneKey === lane.key);
    const done = lots.filter((lot) => ["QA", "DONE"].includes(info.statuses?.get(lot.taskId))).length;
    text(s, lane.id ? `${lane.id} ${lane.title}` : lane.title, area.x + 4, rowY + 2, INK, { maxWidth: labelW - 8, maxLines: Math.max(1, Math.floor((h - 8) / 10)) });
    progressBar(s, area.x + 4, rowY + h - 7, 60, done, lots.length);
    text(s, `${done}/${lots.length}`, area.x + 68, rowY + h - 7, "#93a1b2", { font: "3x5" });
    for (const lot of lots) {
      const status = info.statuses?.get(lot.taskId) ?? "TODO";
      const lx = area.x + labelW + (lot.wave - 1) * cellW + Math.floor((cellW - sq) / 2);
      const ly = rowY + lot.row * cellH + Math.floor((cellH - sq) / 2);
      box(s, lx, ly, sq, sq, STATUS_COLOR[status]);
      if (sq >= 14) text(s, lot.taskId.slice(1), lx + 2, ly + 2, OUTLINE, { font: "3x5" });
      const robots = (info.robots ?? []).filter((r) => r.taskId === lot.taskId);
      robots.forEach((r, i) => box(s, lx + sq - 2 + i * 4, ly - 2, 5, 5, ROBOT_COLOR[r.robot] ?? "#ffffff"));
    }
    rowY += h + 4;
  });
}

// The dialogue box. dlg: { speaker, color, portrait (rows) | null, robot, lines, page, typed (chars shown),
// options, choice, ask: { prompt, note, copied } | null, you: { rows, colors } | null }
export function paintDialogue(s, dlg, t = 0, thingIcon = null) {
  const x = 6;
  const h = 70;
  const y = VIEW.h - h - 6;
  const w = VIEW.w - 12;
  paintPanel(s, x, y, w, h, { fill: "#16121f", border: "#f6e6c8" });
  // portrait
  box(s, x + 6, y + 8, 36, 36, "#2b2b36", dlg.color ?? "#f6e6c8");
  if (dlg.portrait && dlg.robot) {
    const robot = ROBOTS[dlg.robot];
    sprite(offsetSurface({ px: (px, py, c) => s.rect(x + 8 + px * 2, y + 10 + py * 2, 2, 2, c), rect: () => {} }, 0, 0), dlg.portrait, robot.colors, 0, 0);
  } else if (thingIcon) thingIcon(s, x + 8, y + 10);
  // name tag
  const name = dlg.speaker ?? "";
  const nw = textWidth(name) + 10;
  box(s, x + 4, y - 9, nw, 12, dlg.color ?? "#f6e6c8");
  text(s, name, x + 9, y - 7, OUTLINE);
  // the text, typed out
  const tx = x + 50;
  const maxWidth = w - 58 - (dlg.you ? 34 : 0);
  if (dlg.ask) {
    text(s, dlg.ask.note, tx, y + 8, "#93a1b2", { maxWidth });
    box(s, tx - 2, y + 20, maxWidth + 4, 28, "#0f1419", "#6ff0dc");
    text(s, dlg.ask.prompt, tx + 2, y + 23, "#6ff0dc", { maxWidth: maxWidth - 6, maxLines: 2 });
    text(s, dlg.ask.copied ? "Copied. Paste it into Claude Code." : "Select it in the bar below the map and copy it.", tx, y + 54, dlg.ask.copied ? "#4ADE80" : "#ffcf4d", { maxWidth });
    text(s, "SPACE CLOSE", x + w - 8 - textWidth("SPACE CLOSE", "3x5"), y + h - 10, "#93a1b2", { font: "3x5" });
  } else {
    const page = dlg.lines[dlg.page] ?? "";
    const shown = page.slice(0, dlg.typed ?? page.length);
    text(s, shown, tx, y + 8, INK, { maxWidth, maxLines: 6, lineHeight: 10 });
    const more = dlg.page < dlg.lines.length - 1;
    const done = (dlg.typed ?? page.length) >= page.length;
    if (done && more && Math.floor(t * 3) % 2) for (let i = 0; i < 4; i += 1) hline(s, x + w - 14 + i, y + h - 12 + i, 7 - i * 2, "#fff1a8");
    if (done && !more && dlg.options?.length) {
      const ow = Math.max(...dlg.options.map((o) => textWidth(o.label))) + 22;
      const oh = dlg.options.length * 11 + 8;
      const ox = x + w - ow;
      const oy = y - oh - 4;
      paintPanel(s, ox, oy, ow, oh, { fill: "#16121f", border: dlg.color ?? "#f6e6c8" });
      dlg.options.forEach((option, index) => {
        const sel = index === dlg.choice;
        if (sel) for (let i = 0; i < 4; i += 1) vline(s, ox + 6 + i, oy + 6 + index * 11 + i, 7 - i * 2, "#fff1a8");
        text(s, option.label, ox + 14, oy + 5 + index * 11, sel ? "#fff1a8" : INK);
      });
    }
  }
  if (dlg.you) {
    const px = x + w - 38;
    box(s, px, y + 8, 30, 30, "#2b2b36", "#6b7079");
    sprite(s, dlg.you.rows, dlg.you.colors, px + 3, y + 11);
    text(s, "YOU", px + 9, y + 41, "#93a1b2", { font: "3x5" });
  }
}

// The heads-up line: what the owner stands at, the view, the mode. hud: { title, demo, waiting, near, view, connection, t }
export function paintHud(s, hud) {
  const t = hud.t ?? 0;
  // top left: the plan and the mode
  const title = hud.title ?? "";
  const g = gridSurface(240, 12);
  const drawn = text(g, title, 0, 0, INK, { maxWidth: 220, maxLines: 1 });
  const tw = drawn.w;
  box(s, 4, 4, tw + 10, 13, "#16121fcc", null);
  text(s, title, 9, 7, INK, { maxWidth: 220, maxLines: 1 });
  let bx = tw + 18;
  if (hud.demo) {
    const label = "DEMO: SIMULATED RUN";
    box(s, bx, 4, textWidth(label, "3x5") + 8, 13, "#d9a13a", OUTLINE);
    text(s, label, bx + 4, 8, OUTLINE, { font: "3x5" });
    bx += textWidth(label, "3x5") + 12;
  } else {
    const label = hud.connection === "error" ? "SERVER NOT REACHABLE" : "LIVE";
    const color = hud.connection === "error" ? "#EF4444" : "#4ADE80";
    box(s, bx, 4, textWidth(label, "3x5") + 14, 13, "#16121fcc", null);
    s.rect(bx + 4, 8, 4, 5, Math.floor(t * 2) % 2 || hud.connection === "error" ? color : shade(color, -0.3));
    text(s, label, bx + 10, 8, color, { font: "3x5" });
    bx += textWidth(label, "3x5") + 18;
  }
  if (hud.waiting) {
    const label = `${hud.waiting} WAITING FOR YOU`;
    box(s, bx, 4, textWidth(label, "3x5") + 16, 13, "#ffcf4d", OUTLINE);
    s.rect(bx + 5, 7, 1, 5, OUTLINE);
    s.px(bx + 5, 13, OUTLINE);
    text(s, label, bx + 10, 8, OUTLINE, { font: "3x5" });
  }
  // top right: the views and the keys
  const keys = ["1 MAP", "2 YARD", "3 WALK"];
  let kx = VIEW.w - 6;
  for (let i = keys.length - 1; i >= 0; i -= 1) {
    const w = textWidth(keys[i], "3x5") + 6;
    kx -= w + 2;
    const active = hud.view === i + 1;
    box(s, kx, 4, w, 11, active ? "#fff1a8" : "#16121fcc", active ? OUTLINE : null);
    text(s, keys[i], kx + 3, 7, active ? OUTLINE : "#93a1b2", { font: "3x5" });
  }
  const tab = "TAB PANEL";
  text(s, tab, VIEW.w - 6 - textWidth(tab, "3x5"), 18, "#93a1b2", { font: "3x5", shadow: OUTLINE });
  // bottom: what the owner stands at
  if (hud.near) {
    const label = hud.near.length > 70 ? `${hud.near.slice(0, 69)}…` : hud.near;
    const hint = "SPACE TALK";
    const w = textWidth(label) + textWidth(hint, "3x5") + 20;
    const x = Math.round((VIEW.w - w) / 2);
    box(s, x, VIEW.h - 20, w, 15, "#16121fdd", "#fff1a8");
    text(s, label, x + 6, VIEW.h - 16, INK);
    text(s, hint, x + w - 6 - textWidth(hint, "3x5"), VIEW.h - 15, "#fff1a8", { font: "3x5" });
  }
}
