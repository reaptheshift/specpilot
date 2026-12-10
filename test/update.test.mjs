import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { loadPack, readManifest, sha256, workflowFiles, writeManifest } from "../dist/packs.js";
import { applyUpdate, INCOMING_DIR, planUpdate } from "../dist/update.js";

const packs = [loadPack("core"), loadPack("web-app")];
const NEXT_BLOCK = "<!-- BEGIN:nextjs-agent-rules -->\n## Next.js note\n<!-- END:nextjs-agent-rules -->";

/** A project as Specpilot installed it: every workflow file, AGENTS.md with Next.js's block, a manifest. */
function project() {
  const dir = mkdtempSync(join(tmpdir(), "specpilot-update-"));
  const files = workflowFiles(packs.map((p) => p.id));
  for (const [rel, src] of files) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    copyFileSync(src, join(dir, rel));
  }
  writeFileSync(join(dir, "AGENTS.md"), readFileSync(join(dir, "AGENTS.md"), "utf8").trimEnd() + "\n\n" + NEXT_BLOCK + "\n");
  writeManifest(dir, { specpilot: "0.0.1", type: "web-app", stack: "nextjs-supabase", createdAt: "x", projectOwned: ["docs/constitution/Tech.md"] }, [...files.keys()]);
  return dir;
}

/** Pretends the installed version of a file had this content, so this version counts as a change to it. */
function installedAs(dir, rel, content) {
  writeFileSync(join(dir, rel), content);
  const m = readManifest(dir);
  m.files[rel] = sha256(content);
  writeFileSync(join(dir, ".specpilot/manifest.json"), JSON.stringify(m));
}

test("a fresh project needs no update", () => {
  const dir = project();
  const plan = planUpdate(dir, readManifest(dir), packs);
  assert.deepEqual([plan.add, plan.update, plan.merge, plan.remove], [[], [], [], []]);
  rmSync(dir, { recursive: true });
});

test("untouched files are updated, edited ones are merged or kept, the project's own files are left alone", () => {
  const dir = project();
  const up = ".claude/commands/qa.md", mine = ".claude/commands/review.md", both = ".claude/commands/rework.md";
  installedAs(dir, up, "old qa\n");
  installedAs(dir, both, "old rework\n");
  writeFileSync(join(dir, both), "old rework\nmy edit\n");
  writeFileSync(join(dir, mine), readFileSync(join(dir, mine), "utf8") + "my edit\n");
  writeFileSync(join(dir, "docs/constitution/Tech.md"), "my tech doc\n");
  rmSync(join(dir, ".claude/commands/commit.md"));
  writeFileSync(join(dir, "docs/old-guide.md"), "gone upstream\n");
  const m = readManifest(dir);
  m.files["docs/old-guide.md"] = sha256("gone upstream\n");
  writeFileSync(join(dir, ".specpilot/manifest.json"), JSON.stringify(m));

  const plan = planUpdate(dir, readManifest(dir), packs);
  assert.deepEqual(plan.update, [up]);
  assert.deepEqual(plan.merge, [both]);
  assert.ok(plan.keep.includes(mine));
  assert.deepEqual(plan.deleted, [".claude/commands/commit.md"]);
  assert.deepEqual(plan.remove, ["docs/old-guide.md"]);

  applyUpdate(dir, readManifest(dir), packs, plan, "9.9.9");
  const shipped = (rel) => readFileSync(workflowFiles(["core", "web-app"]).get(rel), "utf8");
  assert.equal(readFileSync(join(dir, up), "utf8"), shipped(up));
  assert.equal(readFileSync(join(dir, both), "utf8"), "old rework\nmy edit\n");
  assert.equal(readFileSync(join(dir, INCOMING_DIR, both), "utf8"), shipped(both));
  assert.ok(readFileSync(join(dir, mine), "utf8").endsWith("my edit\n"));
  assert.equal(readFileSync(join(dir, "docs/constitution/Tech.md"), "utf8"), "my tech doc\n");
  assert.ok(!existsSync(join(dir, ".claude/commands/commit.md")));
  assert.ok(!existsSync(join(dir, "docs/old-guide.md")));
  assert.equal(readManifest(dir).specpilot, "9.9.9");

  const again = planUpdate(dir, readManifest(dir), packs);
  assert.deepEqual([again.add, again.update, again.merge, again.remove], [[], [], [], []]);
  rmSync(dir, { recursive: true });
});

test("AGENTS.md: Next.js's block doesn't count as an edit, and survives the update", () => {
  const dir = project();
  installedAs(dir, "AGENTS.md", "# old rulebook\n");
  writeFileSync(join(dir, "AGENTS.md"), "# old rulebook\n\n" + NEXT_BLOCK + "\n");
  const plan = planUpdate(dir, readManifest(dir), packs);
  assert.deepEqual(plan.update, ["AGENTS.md"]);
  applyUpdate(dir, readManifest(dir), packs, plan, "9.9.9");
  const text = readFileSync(join(dir, "AGENTS.md"), "utf8");
  assert.ok(text.startsWith("# Spec-driven workflow (Specpilot)"));
  assert.ok(text.trimEnd().endsWith("<!-- END:nextjs-agent-rules -->"));
  rmSync(dir, { recursive: true });
});
