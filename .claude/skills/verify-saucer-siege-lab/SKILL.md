---
name: verify-saucer-siege-lab
description: Verify Saucer Siege Lab changes, including mission examples, tower aim, CLI sweeps, defense search, soldier takeover, sharing and replays.
---

# Verify Saucer Siege Lab

Covers `lab.html` and `lab/`, including the CLI. The campaign (`index.html`) has its own `verify-saucer-siege` skill.

Run from the checkout root with [uv](https://docs.astral.sh/uv/), Node 22 or newer and Google Chrome. Run `doctor` first, and again if anything looks wrong. Then run the unit tests and every journey your change touches in the [feature map](features/README.md).

```sh
uv run --script .agents/skills/verify-saucer-siege-lab/control.py doctor
node --test "lab/*.test.cjs"
uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive tesla strikes
uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive missions aim arsenal
uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive hero compare share search
```

- `doctor` is read-only. It checks Node, the Lab files, that a bare `node lab/cli.cjs` prints its usage and exits 2, and that the page and `lab/runner.js` share a rules revision.
- `launch` opens a fresh page, waits until it is ready and saves `start.png`. Expect the Hero Drill: wave 5 plus one Blink, a Level 2 Tesla on pad 2, the soldier and `Leaked · 18/20`.
- `--engine chromium` uses Playwright's own Chromium (or `E2E_CHROMIUM` when set) where Chrome isn't installed.
- `--root <checkout>` tests another tree.
- `--live` opens [the published Lab](https://briedle-labs.github.io/saucer-siege/lab.html), while the CLI still runs from `--root`. If their revisions differ, CLI cross-checks fail.

Each journey gets a new headless Chrome context at `https://lab.test/lab.html`, which serves checkout files and blocks all other requests.

| Harness | Needed for | Cannot prove |
| --- | --- | --- |
| `node --test` | Any change to `lab/*.js` or the game scripts it loads | Input, rendering, the CLI's printed output |
| `drive tesla strikes` | `runner.js`, `strikes.js`, `cli.cjs`, rules | The page |
| `drive missions aim` | Missions menu, examples, targeting | Whole missions, timing of player actions |
| `drive arsenal` | Defender or Lab comparison changes | Earning advanced weapons in a campaign |
| `drive hero compare share search` | `lab.html`, `lab/ui.js`, `lab/lab.css`, `search.js` | Hosting, caching, a physical phone, the clipboard |
| The same with `--live` | After each publication, with `--root` set to the published commit | The CLI, which runs from `--root` |

## Evidence

Each run prints its folder, `%LOCALAPPDATA%\SaucerSiegeLab-verify\<run-id>\` on Windows or under the temp directory elsewhere. It holds `actions.jsonl`, a PNG per step and each CLI output as `<name>.json`. A pass prints `PASS drive …` and logs `pass`. A browser failure logs the reason and saves `failure-<n>.png` for each open context.

- Prove changes through player controls and the shipped CLI, never internal setters or test-only hooks. Check effects beyond the screen too: link contents, storage and blocked requests.
- Zero pads, timings or simulated plans mean a broken harness, never a pass.
- Trust a new check only after it fails for the intended reason with `--root` on a copy that contains the bug.
- Report an entry point you could not reach as unreached, with the command tried and the missing precondition. Never report it as verified through another one.

## Cleanup

Chrome closes on success and failure, logged as `cleanup` with `disconnected: true`. No ports are opened. The evidence folder is kept. After an interrupted run, stop only the PIDs in its `launch` entry, after checking that each still belongs to Chrome. Never kill processes by name.

When you add a journey to [control.py](control.py), add its feature file too. After each use, apply [Skill improvement](../../../CONTRIBUTING.md#skill-improvement) and keep checks that catch real Lab bugs.
