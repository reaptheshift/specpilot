// The README hero (assets/loxper.png): the world page's own art (plan-view/world-*.js), staged as one scene.
// Run: node assets/make-hero.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const PV = fileURLToPath(new URL("../packs/core/files/.claude/tooling/plan-view/", import.meta.url));
const A = await import(pathToFileURL(PV + "world-art.js"));
const { ROBOTS } = await import(pathToFileURL(PV + "world-sprites.js"));
const HERE = dirname(fileURLToPath(import.meta.url));

const W = 480, H = 282, T = 1.3;
const s = A.gridSurface(W, H);
const biome = A.BIOMES.neon;
for (let ty = 0; ty < Math.ceil(H / 16); ty++) for (let tx = 0; tx < Math.ceil(W / 16); tx++) A.paintGround(s, biome, tx, ty, 7);

// ---- the title: LOXPER, big, lit from the top like the CLI's
const G = {
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
};
const TCOL = ["#fff1a8", "#ffe07a", "#ffcf4d", "#f5b53a", "#e89b2c", "#d4801f", "#b8661a"];
const C = 5;
const word = "LOXPER";
const tw = word.length * 5 * C + (word.length - 1) * C;
const tx0 = Math.round((W - tw) / 2), ty0 = 6;
const cells = [];
[...word].forEach((ch, i) => G[ch].forEach((line, r) => [...line].forEach((v, c) => v === "#" && cells.push([tx0 + (i * 6 + c) * C, ty0 + r * C, r]))));
for (const [x, y] of cells) s.rect(x + C, y + C, C, C, "#2a1408");
for (const [x, y] of cells) s.rect(x, y + C, C, C, "#5a2e0c");
for (const [x, y, r] of cells) s.rect(x, y, C, C, TCOL[r]);
const sub = "spec-driven agentic development";
A.text(s, sub, Math.round((W - A.textWidth(sub)) / 2), ty0 + 7 * C + 8, "#b9a7d9", { shadow: "#16121f" });

// ---- the archive and the factory
A.paintThing(s, "works", 4, 62, "built", T);
A.paintThing(s, "charter", 72, 62, "built", T);
A.paintThing(s, "vault", 140, 62, "built", T);
A.paintThing(s, "cornerstone", 208, 62, "built", T);
A.paintThing(s, "board", 284, 92, null, T);

// ---- the big build: a rover, half built
A.paintThing(s, "pad", 340, 62, null, T, { w: 134, h: 112 });
const kind = "rover";
const n = A.monumentOrder(kind).length;
const mon = A.MONUMENTS[kind];
A.paintMonument(s, kind, 340 + Math.floor((134 - mon.w * 2) / 2), 62 + 14, [
  { from: 0, to: Math.floor(n * 0.42), status: "DONE" },
  { from: Math.floor(n * 0.42), to: Math.floor(n * 0.5), status: "QA" },
  { from: Math.floor(n * 0.5), to: Math.floor(n * 0.58), status: "BUILDING", progress: 0.6 },
], T);

A.paintRoad(s, biome, 0, 132, 338, 14, 3);

// ---- the yard: four lots, a robot in the path left of each
const LY = 172;
const lots = [
  { taskId: "T003", status: "REVIEW", x: 96 },
  { taskId: "T004", status: "BUILDING", progress: 0.55, x: 160 },
  { taskId: "T005", status: "BUILDING", progress: 0.12, x: 224 },
  { taskId: "T007", status: "REWORK", x: 288 },
];
for (const lot of lots) A.paintLot(s, lot.x, LY, lot, T, biome);
const at = (lot, key, frame) => {
  const r = ROBOTS[key];
  const x = lot.x - r.w + 1, y = LY + 42 - r.h;
  A.paintRobot(s, key, frame, x, y);
  return { x, y, cx: x + Math.floor(r.w / 2) };
};
const toma = at(lots[0], "toma", "work");
A.paintFx(s, "scan", lots[0].x + 11, LY + 8, T, "#2DD4BF");
const bram1 = at(lots[1], "bram", "work");
A.paintFx(s, "spark", lots[1].x + 16, LY + 22, T, "#ffcf4d");
const bram2 = at(lots[2], "bram", "talk");
A.paintFx(s, "beam", bram2.cx, LY + 42, 0.55, "#ffe07a");
const mendel = at(lots[3], "mendel", "work");
A.paintFx(s, "spark", lots[3].x + 18, LY + 26, T + 0.3, "#ff7a6e");
for (const [r, label, color] of [[toma, "TOMA", "#2DD4BF"], [bram1, "RADE 1", "#ff9a1a"], [bram2, "RADE 2", "#ff9a1a"], [mendel, "SPASA", "#e2443f"]]) A.paintTag(s, r.cx, r.y - 10, label, color);

// ---- Sveta on her stand, and you
A.paintThing(s, "stand", 4, 186, "conducting", T);
A.paintRobot(s, "mira", "talk", 20, 168);
A.paintTag(s, 28, 159, "SVETA", "#d9a13a");
A.paintPlayer(s, { hair: "#3a2416", skin: "#f1c6a0", shirt: "#3d7bd9", pants: "#2b2b36", shoe: "#16121f" }, "right", 0, 56, 196);
A.paintTag(s, 64, 187, "YOU", "#f6e6c8");

// Vida at the big build
A.paintRobot(s, "nixie", "work", 352, 182);
A.paintTag(s, 360, 173, "VIDA", "#b48ae6");

// ---- what they say
A.paintBubble(s, 40, 157, "Rade 2, T005 is yours.", "#d9a13a", { maxWidth: 74 });
A.paintBubble(s, toma.cx + 6, LY - 2, "Show me.", "#2DD4BF");
A.paintBubble(s, bram1.cx + 4, LY - 2, "Built.", "#ff9a1a");
A.paintBubble(s, mendel.cx + 10, LY - 2, "Not a screw more.", "#e2443f");
A.paintBubble(s, 412, 182, "What if it's empty?", "#b48ae6", { maxWidth: 120 });

// ---- a slim talk bar: Sveta to you
A.paintPanel(s, 6, 234, W - 12, 42, { fill: "#16121f", border: "#f6e6c8" });
const face = A.portrait("mira");
A.box(s, 12, 239, 34, 34, "#2b2b36", "#d9a13a");
A.sprite({ px: (x, y, c) => s.rect(13 + x * 2, 240 + y * 2, 2, 2, c), rect: () => {} }, face, ROBOTS.mira.colors, 0, 0);
A.text(s, "SVETA", 54, 241, "#d9a13a", { font: "3x5" });
A.text(s, "Two building, one being checked, one being mended. Nothing needs you yet.", 54, 251, "#f6e6c8", { maxWidth: W - 70 });
A.text(s, "SPACE TALK", W - 12 - A.textWidth("SPACE TALK", "3x5"), 266, "#93a1b2", { font: "3x5" });

writeFileSync(join(HERE, "loxper.png"), s.toPNG(3));
console.log("wrote assets/loxper.png");
