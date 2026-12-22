---
name: verify-saucer-siege-lab
description: Verify Saucer Siege Lab changes, including mission examples, per-tower aim, CLI sweeps, defense search, soldier takeover, sharing and replays in headless Chrome.
---

# Verify Saucer Siege Lab

The Lab is `lab.html` plus `lab/` in the Saucer Siege checkout. It has two surfaces: the Node CLI (`node lab/cli.cjs`) and the page. [control.py](control.py) drives both. The campaign (`index.html`) has its own `verify-saucer-siege` skill.

## Launch

Run from the checkout root. You need [uv](https://docs.astral.sh/uv/), Node 22 or newer and Google Chrome. The first run caches the pinned Playwright library. These commands work the same in Bash and PowerShell.

```sh
uv run --script .agents/skills/verify-saucer-siege-lab/control.py launch
```

Nothing stays running. Each browser command starts its own headless Chrome and opens `https://lab.test/lab.html` in a new context. That origin serves files from the checkout and blocks all other requests. The command waits until the page is ready, takes `start.png`, and closes Chrome when it exits. Ready means `Lab` and `LabSearch` are loaded, the verdict bar shows `perfect` or `leaked`, the board shows 10 pads, and the canvas has painted. A fresh page loads the Hero Drill preset: wave 5 plus one Blink, a Level 2 Tesla on pad 2, the soldier, and a `Leaked · 18/20` verdict.

## Doctor

Run this first, and again whenever anything looks wrong. It only reads.

```sh
uv run --script .agents/skills/verify-saucer-siege-lab/control.py doctor
uv run --script .agents/skills/verify-saucer-siege-lab/control.py doctor --live
```

It checks the Node version, the required Lab files, that a bare `node lab/cli.cjs` prints its usage and exits 2, and that the page runs the same rules revision as this checkout's `lab/runner.js`. Use `--root <checkout>` to check another tree. Use `--live` to check [the published Lab](https://briedle-labs.github.io/saucer-siege/lab.html). The two combine: `--live --root <checkout>` opens the published page and runs that checkout's CLI. If the live revision differs from the checkout's, the published page and the CLI disagree, and CLI cross-checks will fail.

## Drive

Read the [feature map](features/README.md) and drive every journey your change touches. Run the unit tests first:

```sh
node --test "lab/*.test.cjs"
uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive tesla strikes
uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive missions aim arsenal
uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive hero compare share search
uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive hero compare share search --live
```

| Harness | Proves | Cannot prove | Needed for |
| --- | --- | --- | --- |
| `node --test` | Runner, search and balance numbers against the engine | Input, rendering, the CLI's printed output | Any change to `lab/*.js` or the game scripts it loads |
| `drive tesla strikes` | The CLI's printed sweeps agree with `game.js` ticked directly and with fresh replays of their links | The page | `runner.js`, `strikes.js`, `cli.cjs`, rules |
| `drive missions aim` | Both sets of example scores and links agree with the CLI. A fresh phone loads the same aim and shield count. | Playing whole missions and testing the timing of player actions | Missions menu, examples, targeting |
| `drive arsenal` | The phone comparison ranks both campaigns on the same site and updates when the budget changes. | Earning advanced weapons during a campaign | Defender or Lab comparison changes |
| `drive hero compare share search` | Clicks and touch taps in clean Chrome contexts, pinned differences, restored links, and verdicts checked against `node lab/cli.cjs run <link>` | Hosting, caching, a physical phone, the clipboard | `lab.html`, `lab/ui.js`, `lab/lab.css`, `search.js` |
| `--live` | The published page with the same journeys | The CLI, which runs from `--root` | After each publication, with `--root` set to the published commit |

Several features can share one command, and each browser journey gets its own context. Typical times are: doctor 5 s, `tesla strikes` 3 s, `hero` 10 s, `share` 15 s, `search` 25 s.

## Evidence

Each run prints its folder, `%LOCALAPPDATA%\SaucerSiegeLab-verify\<run-id>\` on Windows or the temp directory elsewhere. The folder holds `actions.jsonl` (every click, tap, board point, CLI call and verdict), a PNG per step, and each CLI output as `<name>.json`. A pass ends with `PASS drive …` and a `pass` entry in the log. A failure saves `failure-<n>.png` for each open context, and the failure entry holds the reason.

Prove changes through player controls and the shipped CLI. Never call internal setters or test-only hooks. Capture the action and its result, and check its effects beyond the screen as well: link contents, storage and blocked requests. The drives decode `#lab=` links in Python, independently of the page.

- A drive that observed nothing fails. Zero pads, zero timings or zero simulated plans count as a broken harness, never a pass.
- Trust a check once you have seen it fail. Run it with `--root` against a copy or worktree that contains the bug, and confirm it fails for the intended reason.
- Report an entry point you could not reach as unreached, with the command you tried and the missing precondition. Never report it as verified through another entry point.

## Cleanup

`finally` blocks close every context and then Chrome, on success and on failure. The log records Chrome's process IDs at launch and `cleanup` with `disconnected: true`. Playwright deletes the temporary profile. No ports are opened. If a run is interrupted, stop only the PIDs in its `launch` entry, and only after checking that each one still belongs to Chrome. Never kill processes by name. The evidence folder is kept.

## Helpers

[control.py](control.py) implements every command. `--help` lists the options. When you add a journey, add its feature file at the same time. After each use, apply [Skill improvement](../../../CONTRIBUTING.md#skill-improvement) and keep checks that catch real Lab bugs.
