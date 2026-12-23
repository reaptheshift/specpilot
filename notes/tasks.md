# Tasks

The owner's list from 2026-12-23, for whoever picks one up (the owner or an agent). Not shipped. Tick a box when it's done and checked, and write what was decided in the same place.

**Scope of the game:** the idea is complete. Tasks 3 to 8 finish and polish it; new game ideas go to the owner first.

| # | Task | Waits for | Release |
|---|------|-----------|---------|
| **1** | Loxper's own GitHub repo and npm package | the owner (name, publishing) | 0.6.0 |
| **2** | Try the website template from idea to launch | – | before 0.6.0 is published |
| **3** | Game: full screen | – | 0.7.0 |
| **4** | Game: sounds | – | 0.7.0 |
| **5** | Game: every visual flow checked, then improved | 3 | 0.7.0 |
| **6** | Game: builds that really differ | – | 0.7.0 |
| **7** | Game: achievements screen | – | 0.7.0 |
| **8** | Game: test everything, then join `main` | 3–7 | 0.7.0 |
| **9** | Design module: web apps first, then websites | the owner's principles | 0.8.0 |
| **10** | Loxper fits how technical the owner is | – | 0.8.0 |
| **11** | Any agent, mixed crews, local models | – | **1.0.0** |
| **12** | Website with everyone's achievements | 1, 7 | later, an extension |
| **13** | Weekly version refresh can open its pull request | the owner (one setting) | now |

The release column is a proposal. Fixed by the owner: task 11 comes before 1.0.0.

---

## Release

### 1. Loxper's own GitHub repo and npm package

**Why:** the package is still `create-specpilot` 0.5.0 for everyone, and the repo is still `reaptheshift/specpilot`. `create-loxper` isn't on npm yet.

- [ ] Rename the repo on GitHub. **Owner decides the name** (★ `reaptheshift/loxper`).
- [ ] Put the new address in `install.ps1`, `README.md`, `CHANGELOG.md` (the Windows line), `CLAUDE.md`, `package.json`, `forwarder/package.json` and `packs/web-app/scaffold/README.md`.
- [ ] Push `main` and check the results on GitHub, Windows included.
- [ ] Release 0.6.0 by `CLAUDE.md` → Release. **The owner publishes:** `create-loxper`, then `forwarder/`, then deprecates the old `create-specpilot` versions (never unpublishes them).
- [ ] Try it from npm on a clean Mac folder and on Windows, then tag the commit and write the GitHub release.

**Done when**
- `npx create-loxper@latest` makes a project on Mac and on Windows.
- `npx create-specpilot@latest` leads to Loxper.
- The one-line Windows install works from the new address.
- `git grep reaptheshift/specpilot` finds nothing except history.

### 13. Weekly version refresh can open its pull request

**Why:** it failed on December 14 and 21. The tests in it passed; GitHub refused the pull request.

- [ ] **Owner:** GitHub → the repo's Settings → Actions → General → turn on "Allow GitHub Actions to create and approve pull requests".
- [ ] Run "Refresh pinned versions" by hand and check that the pull request appears.

---

## Game

Works on the branch `game` (`../specpilot-game`); how it's built is in `notes/game.md` there.

### 3. Full screen

**Why:** you should be inside the world, not looking at a picture of it on a web page. Today it's always 16:9: other window shapes get empty bars, and up to a fifth of the window can stay empty.

- [ ] The world fills the whole window at any size and shape: a wider window shows more city, not bars.
- [ ] **Walk in** goes to the browser's full screen; a key and a button switch it on and off. Mind that Esc always leaves full screen, and today it also closes windows.
- [ ] The chat, the character card, the panel and the blueprint look like parts of the game, not of a web page.
- [ ] The game is the first thing the server opens; the 3D graph and the Plan overview are reached from it.

**Done when** there are no empty bars and all text is sharp at 1280×720, 1440×900, 1920×1080, 3440×1440 and in a tall, narrow window, and everything can be reached without leaving full screen.

### 4. Sounds

**Why:** today there are nine short beeps (pick up, place, crane…). Walking, driving, voices and the environments are silent.

**Decide first:** sounds made in code, as now (★ no files, no licenses, small package), or recorded ones.

- [ ] **Base:** separate volumes for effects, voices and ambience, one switch for everything, silence when the tab is hidden.
- [ ] **Walking:** steps by surface (grass, sand, snow, metal, wood), faster when running.
- [ ] **Driving:** the motorbike and the tractor each have an engine that follows the speed, with start and stop; the trailer rattles, more when it's loaded.
- [ ] **Pieces:** pick up, put down, load, unload, crane, set in place; a bigger one for a finished part, a finished milestone and the whole build.
- [ ] **Robots talking:** each of the five has its own voice, in time with the text.
- [ ] **Ambience:** one for each environment: meadow, sand, snow, neon, rust, harbor, orbit.
- [ ] **The rest:** opening the blueprint and the map, a task that landed, a finding, a robot calling you.

**Done when**
- Every action above is heard, and the settings are remembered.
- Nothing plays before the first key press, nothing clicks or cuts off, and the game stays smooth.
- The owner has listened to all seven environments and approved them.

### 5. Every visual flow checked, then improved

**Why:** the parts were checked one by one, never all of it as one experience.

- [ ] **List** every flow: first visit, character by hand and from a photo, walking, talking and writing with attachments, a piece by hand, by trailer and by crane, blueprint, map, yard, a piece returned to rework, a finished milestone, the finished build, a plan that grows, a lost server, a missing key.
- [ ] **Go through each one** in all seven environments, with pictures. Write down what's unclear, ugly or slow, worst first.
- [ ] **Check the old list too** (`notes/loxper-world.md`): robots small and easy to miss, bubbles covering what's above them, robots fading out instead of walking, a robot's number changing during a run.
- [ ] **Show the owner the findings,** then improve: look, movement, feedback, what's clickable.
- [ ] Take the same pictures again and put them side by side.

**Done when** every finding is fixed or the owner chose to leave it, and someone who has never seen the game places their first piece without help.

### 6. Builds that really differ

**Why:** everyone's build should be their own. Today there are 29 kinds, and each one varies by project. Nothing checks how alike two builds are, and nothing knows what you built before.

- [ ] Draw 100 random builds on one sheet and mark the ones that look alike.
- [ ] More kinds, and bigger differences inside a kind: proportions, silhouette, materials, extras.
- [ ] Never the same kind twice in a row for the same person (uses the achievements from task 7).
- [ ] The crew's own designs come from what the project is for, and are compared with your earlier builds before they're accepted.
- [ ] A test that fails when two builds are too alike.

**Done when** the owner looks at 50 builds and finds no two that feel the same, and ten projects in a row by one person give ten different things.

### 7. Achievements screen

**Why:** what you build should stay. Today a build lives only inside its project's folder; delete the project and it's gone.

- [ ] Save every finished build on the computer, outside the project: the picture, the blueprint, the project's name, the dates, how many milestones and tasks, who built it and on which models.
- [ ] A screen in the game that shows all of them, across projects, with a closer look at each.
- [ ] Unfinished projects appear as blueprints with how far they are.
- [ ] Finishing a build shows it going into the collection.
- [ ] Save the picture as a file.

**Done when** a finished build appears by itself, is there from another project and after its own project is deleted, never appears twice, and Demo adds nothing.

### 8. Test everything, then join `main`

- [ ] Play one real project from an empty field to the finished build, with a real `/plan-project` that draws the blueprint and a real `/autopilot`.
- [ ] Chrome, Safari and Firefox on a Mac; Chrome and Edge on Windows.
- [ ] A plan with more than 120 tasks stays smooth.
- [ ] Codex in Work, Cursor in Talk and Work, attachments of every allowed kind.
- [ ] Check whether Codex in Talk can read `.env` files and files outside the project; close it or say it clearly in the chat.
- [ ] The main flows as an automatic browser test in `test/`, so they're checked on every change.
- [ ] Merge into `main`, all tests, release 0.7.0.

**Done when** every flow from task 5 works in every browser above, no known fault loses the player's work, and the game is on `main`.

### 12. Website with everyone's achievements (later, an extension)

**The idea:** a simple landing page that lists what people built with Loxper, by their GitHub account. When your build is finished, you choose to submit it.

**Owner decides first:** the domain; what's public (★ the picture, the build's name, the GitHub name and the date; the project's name only if you turn it on); whether you look at submissions before they appear.

- [ ] **Submit** from the achievements screen: sign in with GitHub, see exactly what will be public, confirm. Nothing is ever sent by itself.
- [ ] **The service:** takes a submission, checks it, and draws the picture from the blueprint itself instead of accepting anyone's image.
- [ ] **The page:** what Loxper is, the newest builds, a page for each person.
- [ ] Remove your own build; report someone else's.

**Done when** a build finished on one computer is on the page after one confirmation, under the right GitHub account, and its owner can remove it.

---

## Structure

### 2. Try the website template from idea to launch

**Why:** its code is tested, the conversation and the building never were (`notes/website-template.md` → Not proven yet).

- [ ] Choose a real small site: Astro, one form, two languages. (The landing page from task 12 would fit, once its content is decided.)
- [ ] `/plan-project` from the first message to an approved plan: note every question that was unclear, missing or unnecessary.
- [ ] Build it with `/autopilot`, deploy to staging, send the form, check the email arrives.
- [ ] Do it once without a design and once with one.
- [ ] Fix what was found in `packs/website/`, then plan the same idea again and compare.
- [ ] Try the rest of the "Not proven yet" list: Next.js on Cloudflare, the admin, `/site-checkup`.

**Done when** a site made only through Loxper runs on staging with a working form, two languages and 90 or more in Unlighthouse, and nobody fixed its code by hand.

### 9. Design module: web apps first, then websites

**Why:** many people start without a design, and the result then looks generated. (Heard as "node design" in the dictation; read as **no design**, the open topic in `notes/design.md`.)

**Needs from the owner:** the design principles, in your own words. You decided on 2026-12-22 that you write them, so nobody invents them. For web apps a short list is enough.

- [ ] **Web apps** (first): a design skill in `packs/web-app/` with your principles, a theme for shadcn/ui chosen from the answers in planning, and a visual check after the first screens.
- [ ] **Websites:** change `site-design` and the core's `design-quality` list the way you want them.
- [ ] **When there is a design** (Figma, HTML, pictures): web apps get the same path websites already have, with the design system before any screen.
- [ ] Build the same small app and the same small site before and after, and compare the pictures.

**Done when** an app and a site made without a design follow your principles and you'd show them to a client.

### 10. Loxper fits how technical the owner is

**Why:** someone who knows nothing about code should be able to build a project correctly. Today Loxper talks plainly in places, but doesn't know who it's talking to.

- [ ] Go through a whole project as someone non-technical and write down every place where they'd stop: words, choices, accounts, the terminal, errors.
- [ ] Find out the level in the first conversation (★ one plain question with three answers: I don't write code · I know a little · I'm a developer), save it in the project, and let it be changed later.
- [ ] **What it changes for a non-technical owner:** a smaller first version, fewer outside services, technical decisions made for them with the reason in plain words, guides with every click, errors that say what to do next, one next step at a time.
- [ ] **What it never changes:** the checks, the verifiers, the proof and security.
- [ ] A developer gets the opposite: shorter messages, more choices, the technical detail.
- [ ] Try it with one real non-technical person.

**Done when** that person gets a small app from idea to staging alone, and never meets a technical question or word that isn't explained.

### 11. Any agent, mixed crews, local models (before 1.0.0)

**Why:** Loxper must not depend on Claude. Today the workflow runs only in Claude Code: the commands, agents, skills and permissions are in `.claude/`, all six agent files say `model: opus`, and `/autopilot` starts Claude's own subagents. Only the game's chat already runs other tools (Codex tested, Cursor not).

- [ ] **Map it:** what each tool has for commands, agents, skills, permissions and parallel work: Claude Code, Codex, Cursor, Gemini CLI, OpenCode. Decide with the owner which ones 1.0.0 supports.
- [ ] **One source:** the workflow is written once, and `create-loxper` writes it for the tools you choose. `update` keeps them all current.
- [ ] **A runner for any tool:** `/autopilot` gives a job to Claude, Codex or another tool with the same brief and gets the same report back. Start from `game-agents.mjs`.
- [ ] **A model for each robot:** Rade on one, Toma on another, chosen once per project and shown in the game. When a tool is missing or out of quota, a clear message or the replacement you chose.
- [ ] **The same limits everywhere:** what Claude isn't allowed to do, no other tool can do either.
- [ ] **Local models** (Ollama, LM Studio): which jobs they're good enough for, with a short test before one gets a job.
- [ ] **Prove it:** the same small project built with Claude alone, Codex alone and both together; compare the results, the time and the cost.

**Done when** one milestone is built by a mixed Claude and Codex crew with every check passed, one robot works on a local model, a project can be run without Claude installed, and the documentation says so. Then 1.0.0.

---

## What the owner needs to give

| For | What |
|-----|------|
| 1 | The repo's new name; publishing on npm |
| 13 | One setting on GitHub |
| 4 | Sounds made in code, or recorded |
| 9 | The design principles, web apps first |
| 11 | Which tools 1.0.0 must support |
| 12 | The domain, and what's public |
