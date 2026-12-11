---
name: proof-ladder
description: How agents prove that a change works, in any kind of project. The three rungs (tests, automated proof of what the user sees or uses, the owner's check), the rung-2 tools for each kind of interface (web, mobile, desktop, command line, APIs, hardware input), and how Tech.md records them. Load in every verifier, in the implementer and reworker for their self-check, and in the planners when they set up a project's checks.
---

# Proof ladder

A change is proven, never assumed. Reading the code is not evidence. Every change is proven at the highest rung available for it, and every verdict names the rung and the evidence.

| Rung | What proves it | Verdict |
|------|----------------|---------|
| **1. Tests** | The project's checks and tests (`docs/constitution/Tech.md` § Checks) prove the logic. Always required | PASS, with the check or test output |
| **2. Automated proof of what the user sees or uses** | A tool drives the real interface and captures evidence: screenshots, output, recordings | PASS, with the evidence paths |
| **3. The owner's check** | Only a person can confirm it: live hardware, how it feels on a real device, an inbox, a third-party dashboard | MANUAL: exact steps and the expected result. It waits for the owner in `/qa` |

- **Never pass what wasn't proven.** An agent never passes a rung-3 item: it is MANUAL, and the owner's confirmation is the evidence.
- **Use the highest rung that exists** for the interface. When Tech.md lists a rung-2 tool that isn't set up yet, the item is NOT VERIFIED ("<tool> not set up"), not MANUAL: setting it up is planned work.
- **Logic stays on rung 1.** A screenshot of the right result doesn't replace a test of the rule behind it.

## Rung 2 by interface

| Interface | Tool | Evidence |
|-----------|------|----------|
| Web pages, in a browser | The UI check: breakpoints, overflow, accessibility, screenshots (`ui-verification` skill; a ready implementation in `.claude/tooling/`) | Screenshots per breakpoint, `report.json` |
| Desktop app on web technology (Electron, Tauri) | Playwright driving the Electron window; WebDriver for Tauri | Window screenshots per state |
| Mobile app | The iOS Simulator or Android emulator: screenshots (`xcrun simctl io booted screenshot`, `adb exec-out screencap -p`) and flows (Maestro). Flutter: integration tests and golden (screenshot) tests | Screenshots per screen and state |
| Native desktop app | The platform's UI tests (XCUITest for macOS, WinAppDriver or UI Automation for Windows) and window screenshots | Test output, screenshots |
| Command line or terminal UI | Snapshot tests of the output on fixed inputs (for example `insta` in Rust, `syrupy` in Python, golden files) and runs in a temporary folder | Snapshot files, test output |
| API or service | Integration tests against the running service; recorded requests and responses | Test output |
| Hardware input (camera, microphone, sensors) | A recorded input as a fixture (a short video, an audio clip, a sensor log) fed in place of the device | Test output on the fixtures. The live device is rung 3 |
| Email, payments, other outside services | Their test or sandbox mode, behind the outside-system switch (`AGENTS.md` § 3) | The test system's response or log |
| A deploy (preview, staging) | The deployed app answering with its own content: a page fetched past the host's login (for Vercel, its Protection Bypass for Automation, when the owner has set one up), or at least the deployment's build output listing the app's routes. "Ready" and a redirect to the host's login prove nothing about the app | The fetched page or the output list |

Tools change: check the current tool and how it's used on the web before setting one up (`AGENTS.md` § 8).

## Tech.md records the ladder

`docs/constitution/Tech.md` § 5 **How changes are proven** has one row per interface the project has: its rung-2 tool and command, and what stays for the owner's check. A template fills it. Without a template, `/plan-project` (or `/adopt-project`) fills it with the owner, and M01 sets the tools up before the first feature task.

- Agents use the tools listed there. A task that changes an interface with no row is a plan gap: report it instead of improvising a tool.
- An older project whose Tech.md has no such section: the UI check row in § Checks is the browser rung, and the other interfaces have rung 1 and rung 3 only.

## Reporting

Name the rung in every verdict line:

```
AC3 | PASS | rung 2: ui-check core set, .evidence/<run ID>/T014/
AC4 | PASS | rung 1: tests/motion_test.py::test_detects_person_in_fixture
AC5 | MANUAL | rung 3: the live camera: <steps> → <expected result>
```
