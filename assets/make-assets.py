"""Builds assets/banner.svg and assets/demo.svg (the README images). Run: python3 assets/make-assets.py assets"""
import html, json, os, sys
out = sys.argv[1]
VERSION = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "package.json")))["version"]
MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"
SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"

# ---------- banner ----------
stages = ["discovery", "plan", "implement", "verify", "rework", "QA"]
W, H = 880, 230
chip_w, gap = 112, 22
total = len(stages)*chip_w + (len(stages)-1)*gap
x0 = (W - total)/2
cycle = 9.0
chips, css = [], []
for i, s in enumerate(stages):
    x = x0 + i*(chip_w+gap)
    a = i/len(stages)*100; b = a + 100/len(stages)
    css.append(f".c{i}{{animation:glow {cycle}s infinite;animation-delay:{i*cycle/len(stages):.2f}s}}")
    chips.append(f'<g class="c{i}"><rect x="{x:.1f}" y="150" width="{chip_w}" height="34" rx="17" class="chip"/>'
                 f'<text x="{x+chip_w/2:.1f}" y="172" class="chipt">{s}</text></g>')
    if i < len(stages)-1:
        ax = x + chip_w + 4
        chips.append(f'<text x="{ax+gap/2-4:.1f}" y="172" class="arrow">›</text>')
banner = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-label="Loxper: spec-driven agentic development">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1022"/><stop offset="1" stop-color="#141b38"/></linearGradient>
<linearGradient id="tg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7dd3fc"/><stop offset=".5" stop-color="#a78bfa"/><stop offset="1" stop-color="#34d399"/>
<animate attributeName="x1" values="0;-1;0" dur="8s" repeatCount="indefinite"/><animate attributeName="x2" values="1;2;1" dur="8s" repeatCount="indefinite"/></linearGradient>
<radialGradient id="orb" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#a78bfa" stop-opacity=".35"/><stop offset="1" stop-color="#a78bfa" stop-opacity="0"/></radialGradient>
</defs>
<style>
.title{{font:800 58px {SANS};letter-spacing:-1.5px}}
.tag{{font:400 18px {SANS};fill:#aab4d4}}
.chip{{fill:#1b2347;stroke:#2c376a;stroke-width:1}}
.chipt{{font:600 14px {MONO};fill:#c7d0f0;text-anchor:middle}}
.arrow{{font:400 20px {SANS};fill:#4b5788}}
@keyframes glow{{0%,100%{{opacity:.55}}5%,14%{{opacity:1}}22%{{opacity:.55}}}}
g[class^=c] rect{{transition:none}}
{''.join(css)}
@keyframes drift{{0%,100%{{transform:translate(0,0)}}50%{{transform:translate(60px,10px)}}}}
.orb{{animation:drift 12s ease-in-out infinite}}
</style>
<rect width="{W}" height="{H}" rx="18" fill="url(#bg)"/>
<circle class="orb" cx="700" cy="60" r="160" fill="url(#orb)"/>
<text x="{W/2}" y="92" text-anchor="middle" class="title" fill="url(#tg)">Loxper</text>
<text x="{W/2}" y="126" text-anchor="middle" class="tag">Spec-driven agentic development in Claude Code: a Next.js + Supabase template, or any stack</text>
{''.join(chips)}
</svg>
'''
open(f"{out}/banner.svg","w").write(banner)

# ---------- terminal demo ----------
# The CLI's pixel title (src/ui.ts GLYPHS) and its row colours.
GLYPHS = {
  "L": ["█    ", "█    ", "█    ", "█    ", "█████"],
  "O": [" ███ ", "█   █", "█   █", "█   █", " ███ "],
  "X": ["█   █", " █ █ ", "  █  ", " █ █ ", "█   █"],
  "P": ["████ ", "█   █", "████ ", "█    ", "█    "],
  "E": ["█████", "█    ", "████ ", "█    ", "█████"],
  "R": ["████ ", "█   █", "████ ", "█  █ ", "█   █"],
}
TITLE = ["#fff1a8", "#ffe07a", "#ffcf4d", "#f5b53a", "#e89b2c"]
G="#3fb950"; C="#39c5cf"; D="#6e7681"; T="#c9d1d9"; B="#e6edf3"; V="#d9a13a"; S="#7dd3fc"; M="#34d399"; F="#484f58"
# The crew as the CLI draws it (src/ui.ts agentRows): Sveta in the middle, bigger and floating.
RADE, TOMA, SVETA, VIDA, SPASA = "#ff9a1a", "#1f8f80", "#d9a13a", "#8b55c9", "#e2443f"
SHADOW = "#735a2b"
def crew(rade, toma, sveta, vida, spasa, colors=(RADE, TOMA, SVETA, VIDA, SPASA)):
    return [("  " + word, color, 0) for word, color in zip((rade, toma, sveta, vida, spasa), colors)]
CREW = [
 crew("     ", "     ", "   ◦   ", "     ", "     "),
 crew("     ", "     ", " ▄▄▄▄▄ ", "     ", "     "),
 crew("  ▄  ", "  ◉  ", "█ o o █", "  ●  ", "  ▄  "),
 crew("█o o█", "█o o█", " ▀▀▀▀▀ ", "█o o█", "█o o█"),
 crew(" ▀▀▀ ", " ▀▀▀ ", "  ───  ", " ▀▀▀ ", " ▀▀▀ ", (RADE, TOMA, SHADOW, VIDA, SPASA)),
 crew("Rade ", "Toma ", " Sveta ", "Vida ", "Spasa"),
 crew("build", "check", " plan  ", "break", "fix  ", (D,) * 5),
]
lines = [  # (delay seconds, [(text, color, bold)])
 (0.0, [("$ ", D, 0), ("npx create-loxper@latest", B, 1)]),
] + [(1.0, [("  " + " ".join(GLYPHS[ch][row] for ch in "LOXPER"), TITLE[row], 1)]) for row in range(5)] + [
] + [(1.6, segs) for segs in CREW] + [
 (1.6, [("✦ ", V, 0), ("Loxper v" + VERSION, B, 1), (" · Spec-driven agentic development, set up in a minute", "#b9a7d9", 0)]),
 (1.6, [(" ", T, 0)]),
 (2.0, [("┌  ", D, 0), ("Set up a project", V, 0)]),
 (2.3, [("◇  ", G, 0), ("Which language should the agents talk to you in?  ", B, 0), ("English", D, 0), ("   (or Srpski)", F, 0)]),
 (2.7, [("◇  ", G, 0), ("Where should the project go?  ", B, 0), ("my-app", D, 0), ("   (empty: this folder)", F, 0)]),
 (3.1, [("◇  ", G, 0), ("Start from a template?  ", B, 0), ("From a template", D, 0), ("   (or without: any language)", F, 0)]),
 (3.5, [("◇  ", G, 0), ("What are we building today?  ", B, 0), ("Web app", D, 0), ("   (mobile app, website: soon)", F, 0)]),
 (3.9, [("◇  ", G, 0), ("Which stack?  ", B, 0), ("Next.js + Supabase", D, 0)]),
 (4.4, [("◇  ", G, 0), ("VS Code extensions?  ", B, 0), ("Prettier, Tailwind CSS IntelliSense +8", D, 0)]),
 (5.0, [("◆  ", G, 0), ("Add the Loxper workflow ", T, 0), ("(agents, commands, rules, skills)", D, 0)]),
 (5.6, [("◆  ", G, 0), ("Install agent skills ", T, 0), ("(shadcn, Supabase, React, design)", D, 0)]),
 (6.2, [("◆  ", G, 0), ("Connect the Next.js MCP ", T, 0), ("(.mcp.json)", D, 0)]),
 (6.7, [("◆  ", G, 0), ("Install 10 VS Code extensions", T, 0)]),
 (7.3, [("◆  ", G, 0), ("Starter app: ", T, 0), ("built once you approve the plan, in the layout it chose", D, 0)]),
 (7.8, [("◆  ", G, 0), ("Create the git repository and first commit", T, 0)]),
 (8.3, [("└  ", D, 0), ("Done. ", M, 0), ("my-app", B, 1), (" is ready.", T, 0)]),
 (9.0, [("  ", T, 0), ("Next", B, 1)]),
 (9.0, [("  1. ", V, 0), ("Open the project in VS Code and start Claude Code there", T, 0)]),
 (9.0, [("  2. ", V, 0), ("Paste this prompt into Claude Code:", T, 0)]),
 (9.6, [("/plan-project", V, 1)]),
 (10.2, [("  Or start Claude Code with it from this terminal:", T, 0)]),
 (10.2, [('cd my-app && claude "/plan-project"', S, 1)]),
 (10.8, [("  ✦ ", V, 0), ("Happy building!", B, 1)]),
]
cycle = 17.0
TW, LH, top, left = 880, 23, 64, 26
TH = top + len(lines)*LH + 28
rows, css = [], []
for i,(t,segs) in enumerate(lines):
    p = t/cycle*100; q = min(p+1.2, 95)
    css.append(f".l{i}{{animation:l{i} {cycle}s infinite}}@keyframes l{i}{{0%,{p:.2f}%{{opacity:0}}{q:.2f}%,95%{{opacity:1}}100%{{opacity:0}}}}")
    y = top + i*LH
    spans = []
    for (txt,col,bold) in segs:
        w = ' font-weight="700"' if bold else ''
        spans.append(f'<tspan fill="{col}"{w}>{html.escape(txt)}</tspan>')
    extra = ""
    # The pixel title and the crew are drawn on a grid, blocks as rectangles: block characters in a font never line up.
    if 0 < i <= 5 + len(CREW):
        cw, c, art = 8.4, 0, []
        for txt, col, _ in segs:
            for ch in txt:
                x = left + c*cw
                if ch in "█▀▄":
                    art.append(f'<rect x="{x:.1f}" y="{y-14 + (LH/2 if ch == "▄" else 0):.1f}" width="{cw:.1f}" height="{LH if ch == "█" else LH/2:.1f}" fill="{col}"/>')
                elif ch != " ":
                    art.append(f'<text x="{x:.1f}" y="{y}" fill="{"#f6e6c8" if ch == "o" and "█" in txt else col}">{ch}</text>')
                c += 1
        rows.append(f'<g class="l{i}" shape-rendering="crispEdges">{"".join(art)}</g>')
        continue
    rows.append(f'<g class="l{i}">{extra}<text x="{left}" y="{y}" xml:space="preserve">{"".join(spans)}</text></g>')
# typing cover over the first line's command
cmd_x = left + 2*8.4
term = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{TW}" height="{TH}" viewBox="0 0 {TW} {TH}" role="img" aria-label="create-loxper run in a terminal">
<style>
text{{font:14px {MONO}}}
{''.join(css)}
@keyframes type{{0%{{transform:translateX(0)}}1%{{transform:translateX(0)}}8%{{transform:translateX(202px)}}100%{{transform:translateX(202px)}}}}
.cover{{animation:type {cycle}s steps(24,end) infinite}}
@keyframes blink{{0%,49%{{opacity:1}}50%,100%{{opacity:0}}}}
.cursor{{animation:blink 1s steps(1) infinite}}
</style>
<rect width="{TW}" height="{TH}" rx="12" fill="#0d1117"/>
<rect x=".5" y=".5" width="{TW-1}" height="{TH-1}" rx="12" fill="none" stroke="#30363d"/>
<circle cx="22" cy="20" r="6" fill="#ff5f57"/><circle cx="42" cy="20" r="6" fill="#febc2e"/><circle cx="62" cy="20" r="6" fill="#28c840"/>
<text x="{TW/2}" y="25" text-anchor="middle" fill="#6e7681" style="font:13px {SANS}">~/projects</text>
<line x1="0" y1="40" x2="{TW}" y2="40" stroke="#21262d"/>
{''.join(rows)}
<rect class="cover" x="{cmd_x:.1f}" y="{top-16}" width="202" height="22" fill="#0d1117"/>
</svg>
'''
open(f"{out}/demo.svg","w").write(term)
print("ok", TH)
