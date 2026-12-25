---
name: verify-saucer-siege-lab
description: Use before reporting a change to Saucer Siege Lab as done, or to drive Saucer Siege Lab's mission examples, tower aim, CLI sweeps, defense search, soldier takeover, sharing and replays.
---

# Verify Saucer Siege Lab

Covers `lab.html`, `missions.html`, and `lab/`, including the CLI. The campaign (`index.html`) has its own `verify-saucer-siege` skill.

## Launch

Run from the checkout root with [uv](https://docs.astral.sh/uv/), Node 22 or newer and Google Chrome.

```sh
uv run --script .agents/skills/verify-saucer-siege-lab/control.py launch
```

- `launch` opens a fresh headless page at `https://lab.test/lab.html` (serving checkout files and blocking all other requests), waits until ready and saves `start.png`. Expect the Hero Drill: wave 5 plus one Blink, a Level 2 Tesla on pad 2, the soldier and `Leaked · 18/20`.
- `--engine chromium` uses Playwright's Chromium (or `E2E_CHROMIUM` when set) where Chrome isn't installed. Install once with `uv run --no-project --with playwright==1.61.0 playwright install chromium --only-shell` (add `--with-deps` on Linux if system libraries are missing).
- `--root <checkout>` tests another tree.
- `--live` opens [the published Lab](https://briedle-labs.github.io/saucer-siege/lab.html), while the CLI still runs from `--root`. If their revisions differ, CLI cross-checks fail.

## Doctor

Run `doctor` first, and again if anything looks wrong.

```sh
uv run --script .agents/skills/verify-saucer-siege-lab/control.py doctor
```

`doctor` is read-only. It checks Node >= 22, the Lab and mission files, that a bare `node lab/cli.cjs` prints usage and exits 2, and that the page and `lab/runner.js` share a rules revision.

## Drive

Run the unit tests and every journey your change touches in the [feature map](features/README.md).

```sh
node --test "lab/*.test.cjs"
uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive tesla strikes
uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive missions aim arsenal
uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive hero compare share search
```

| Harness | Needed for | Cannot prove |
| --- | --- | --- |
| `node --test` | Any change to `lab/*.js` or the game scripts it loads | Input, rendering, the CLI's printed output |
| `drive tesla strikes` | `runner.js`, `strikes.js`, `cli.cjs`, rules | The page |
| `drive missions aim` | Missions menu, examples, targeting | Whole missions, timing of player actions |
| `drive arsenal` | Defender or Lab comparison changes | Earning advanced weapons in a campaign |
| `drive hero compare share search` | `lab.html`, `lab/ui.js`, `lab/lab.css`, `search.js` | Hosting, caching, a physical phone, the clipboard |
| The same with `--live` | After each publication, with `--root` set to the published commit | The CLI, which runs from `--root` |

For balance or campaign-sim CLI changes, also run `node lab/balance.cjs` or `node lab/siege-sim.cjs` directly. Standalone `hero.html` has no drive here, and full play of `mothership.html` and `command.html` is manual (see [missions](features/missions.md)).

## Evidence

Each run prints its folder: `%LOCALAPPDATA%\saucer-siege-lab-verify\<run-id>\` on Windows or `~/.cache/saucer-siege-lab-verify/<run-id>/` on Linux (`$XDG_CACHE_HOME/saucer-siege-lab-verify/<run-id>/` when set). It holds `actions.jsonl`, a PNG per step and each CLI output as `<name>.json`. A pass prints `PASS drive …` and logs `pass`. A browser failure logs the reason and saves `failure-<n>.png` for each open context.

- Prove changes through player controls and the shipped CLI, never internal setters or test-only hooks. Check effects beyond the screen too: link contents, storage and blocked requests.
- Zero pads, timings or simulated plans mean a broken harness, never a pass.
- Trust a new check only after it fails for the intended reason with `--root` on a copy that contains the bug.
- Report an entry point you could not reach as unreached, with the command tried and the missing precondition. Never report it as verified through another one.

## Cleanup

Chrome closes on success and failure, logged as `cleanup` with `disconnected: true`. No ports are opened. The evidence folder is kept. After an interrupted run, inspect each PID in the `launch` entry and stop only that run's Chrome process—never kill processes by name:

- **Windows PowerShell (not run on Windows):** `Get-Process -Id <pid>` then `Stop-Process -Id <pid>`
- **Linux:** `ps -p <pid> -o pid,comm,args` then `kill <pid>`

## Helpers

When you add a journey to [control.py](control.py), add its feature file too. After each use, apply [Skill improvement](../../../CONTRIBUTING.md#skill-improvement) and keep checks that catch real Lab bugs.
