# Single-Tesla sweep

`node lab/cli.cjs tesla` plays a legal campaign from wave 1 on each of the 10 Vega pads with one Tesla, upgraded between waves whenever affordable. Today best pad 1 keeps 9 of 10 waves perfect and first leaks on wave 10.

`drive tesla` fails on fewer than 10 pads or a pad with no waves (`tesla.json`). It replays the campaign on `game.js` alone, with no Lab code (`tesla-direct.json`). Every row's pad, perfect waves, first leak wave, shields, spend, level and per-wave level, losses, kills and frames must match, and each breach must name the first leak wave.

A pad whose base falls stops early, so the sweep has 89 waves rather than 100. `lab/runner.test.cjs` checks `Lab.tesla()`; this drive checks what the CLI prints.
