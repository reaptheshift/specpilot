// Diagrams on the overview page: Mermaid from the docs, themed to the page in light and dark,
// plus the milestone graph, which the page builds itself from the PLAN.md table.

const MERMAID_URL = "https://cdn.jsdelivr.net/npm/mermaid@12.4.1/dist/mermaid.esm.min.mjs";

let mermaidPromise = null;
let diagramCount = 0;

function cssVariable(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Loads Mermaid once; null when the CDN can't be reached (the page then shows the diagram's source). */
function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import(MERMAID_URL)
      .then((module) => module.default)
      .catch((error) => {
        console.warn("plan-view overview: Mermaid could not be loaded", error);
        return null;
      });
  }
  return mermaidPromise;
}

/** Applies the page's colours to Mermaid. Called before each render pass, so a colour-scheme change is picked up. */
export async function themeDiagrams() {
  const mermaid = await loadMermaid();
  if (!mermaid) return;
  const surface = cssVariable("--card");
  const raised = cssVariable("--card-raised");
  const text = cssVariable("--text");
  const line = cssVariable("--line-strong");
  const accent = cssVariable("--accent");
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: "base",
    fontFamily: cssVariable("--font"),
    themeVariables: {
      darkMode: matchMedia("(prefers-color-scheme: dark)").matches,
      background: surface,
      fontFamily: cssVariable("--font"),
      fontSize: "14px",
      primaryColor: raised,
      primaryTextColor: text,
      primaryBorderColor: accent,
      secondaryColor: surface,
      tertiaryColor: surface,
      lineColor: line,
      textColor: text,
      mainBkg: raised,
      nodeBorder: accent,
      clusterBkg: surface,
      clusterBorder: line,
      titleColor: text,
      edgeLabelBackground: surface,
      attributeBackgroundColorOdd: surface,
      attributeBackgroundColorEven: raised,
      rowOdd: surface,
      rowEven: raised,
    },
    flowchart: { htmlLabels: true, curve: "basis", padding: 12 },
    er: { useMaxWidth: true },
  });
}

/** Draws one diagram into the element; shows its source with a short note when it can't be drawn. */
export async function drawDiagram(element, code) {
  element.classList.add("diagram");
  const mermaid = await loadMermaid();
  if (mermaid) {
    try {
      diagramCount += 1;
      const { svg } = await mermaid.render(`overview-diagram-${diagramCount}`, code);
      element.innerHTML = svg;
      return;
    } catch (error) {
      console.warn("plan-view overview: a diagram could not be drawn", error);
      document.getElementById(`doverview-diagram-${diagramCount}`)?.remove();
    }
  }
  element.innerHTML = "";
  const note = document.createElement("p");
  note.className = "note";
  note.textContent = mermaid ? "This diagram has a mistake in its source, so it is shown as text." : "Diagrams need an internet connection (Mermaid loads from jsDelivr). Its source:";
  const source = document.createElement("pre");
  source.className = "code";
  source.textContent = code;
  element.append(note, source);
}

function statusClass(status) {
  if (/done|🟢/i.test(status)) return "done";
  if (/verified|🟣/i.test(status)) return "verified";
  if (/approved|🔵/i.test(status)) return "approved";
  return "draft";
}

const label = (text) => text.replace(/"/g, "#quot;").replace(/[<>]/g, "");

/** A left-to-right graph of the milestones: an arrow from each milestone to the ones that use it. */
export function milestoneGraph(milestones) {
  const lines = ["flowchart LR"];
  for (const milestone of milestones) {
    const name = milestone.name.replace(/[*_`]/g, "");
    lines.push(`  ${milestone.id}["<b>${milestone.id}</b><br/>${label(name)}"]:::${statusClass(milestone.status)}`);
  }
  for (const milestone of milestones) {
    for (const dependency of milestone.dependsOn) {
      if (milestones.some((other) => other.id === dependency)) lines.push(`  ${dependency} --> ${milestone.id}`);
    }
  }
  const accent = cssVariable("--accent");
  const text = cssVariable("--text");
  const colours = {
    draft: cssVariable("--status-draft"),
    approved: cssVariable("--status-approved"),
    verified: cssVariable("--status-verified"),
    done: cssVariable("--status-done"),
  };
  for (const [name, colour] of Object.entries(colours)) {
    lines.push(`  classDef ${name} stroke:${colour || accent},stroke-width:2px,color:${text}`);
  }
  return lines.join("\n");
}

export { statusClass };
