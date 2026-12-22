# Boss-barrier snapshots

## Sub-features

`node lab/cli.cjs strikes`: wave 12's Mothership against five towers and the soldier. The sweep takes one snapshot on the frame the barrier rises. From it, 100 branches each strike at the boss on a different frame. Each branch's final state is compared with a replay from frame 0, and the output includes held and fallen example links.

## How to get to it (user POV)

Run `node lab/cli.cjs strikes`. The summary reads, for example, `It raises its barrier at 24.4s (frame 1466) … 11 hold, 89 fall … 100 of 100 final states match a replay from frame 0.` The CLI exits 1 when any branch disagrees with its replay.

## Driving it with control.py

Preconditions: Node 22 or newer. No browser is used.

- **Sweep.** `uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive strikes` saves `strikes.json`. It requires exit 0, 100 timings that all match, and windows that include both holding and falling.
- **Replay the links.** The drive passes the held example, the fallen example and the no-strike link each to `node lab/cli.cjs run <link>` in a new process. Each result must equal the sweep's, with shields above 0 only for the held example (`strikes-held.json`, `strikes-fell.json`, `strikes-none.json`).

## Gotchas

A snapshot that shares state with its branches can make the sweep loop forever. The drive's 120 s subprocess timeout turns that hang into a failure.
