# Single-Tesla sweep

## Sub-features

`node lab/cli.cjs tesla`: on each of the 10 Vega pads, a legal campaign from wave 1 with one Tesla, upgraded whenever affordable. Each row reports perfect waves, first leak wave, shields, spend, final level and a per-wave log.

## How to get to it (user POV)

A player or agent runs `node lab/cli.cjs tesla` and reads the JSON summary, for example: best pad 1 keeps 9 of 10 waves perfect and first leaks on wave 10.

## Driving it with control.py

Preconditions: Node 22 or newer. No browser is used.

- **Sweep.** `uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive tesla` saves `tesla.json` and fails on empty coverage, meaning fewer than 10 pads or a pad with no waves.
- **Compare with the engine.** The drive runs the same campaign against `game.js` alone (`Game.tick` at 1/60 s, with no Lab or Drill code) and saves `tesla-direct.json`. Every row's pad, perfect waves, first leak wave, shields, spend, level and per-wave `[level, lost, kills, frames]` must match, and each breach must name the first leak wave.

## Gotchas

`node --test lab/runner.test.cjs` checks `Lab.tesla()` against sandbox runs. This drive checks what the CLI prints. A pad whose base falls stops early, so the sweep has 89 waves rather than 100.
