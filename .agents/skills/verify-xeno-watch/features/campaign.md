# Campaign and endless play

## Sub-features

Lose a run, try again, finish all twelve waves and carry the defense forward.

## How to get to it (user POV)

Use Start wave until the end screen appears. Choose Play again after defeat or Continue in endless mode after victory.

## Driving it with control.py

Preconditions:

Use the original fleet and economy. Allow several minutes for real-time play at 3×.

- **Lose and retry.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive campaign` leaves a single Pulse at site 2 until the base falls. Check `loss.png` and the new game's full shields.
- **Defend Vega Rift.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive campaign` buys seven towers over multiple waves as credits allow, then upgrades them. Each clear is captured. Expect Sector secured after wave 12.
- **Keep playing.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive campaign` selects endless mode with shields intact, plays wave 13 and captures the 14/∞ counter in `endless.png`.

## Gotchas

The campaign uses ordinary waves. Different prices or enemy timings can change this strategy's result. A simulated win does not establish that the victory dialog works.
