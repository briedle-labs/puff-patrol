# Campaign and endless play

## Sub-features

Lose a run, try again, finish all twelve waves and carry the defense forward.

## How to get to it (user POV)

Use Start wave. Pick technology after waves 3, 6 and 9. Tap Break barrier when the Mothership shields itself. Choose Play again after defeat or Continue in endless mode after victory.

## Driving it with control.py

Preconditions:

Use the original fleet and economy. Allow several minutes for real-time play at 3×.

- **Lose and retry.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive campaign` leaves a single Pulse at site 2 until the base falls. Check `loss.png` and the new game's full shields.
- **Choose tech.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive research` checks all three cards in five window sizes. Decide later, reopen and press 3. Look for Power cells in `loadout.png` and the eight-kill charge in `battery.png`.
- **Defend Vega Rift.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive campaign` buys seven towers with earned credits, upgrades them and chooses Frost shells, Shatter and Overdrive. Check the live health meter in `boss.png`, the boosted towers after the barrier breaks in `overdrive.png` and Sector secured after wave 12.
- **Keep playing.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive campaign` selects endless mode with shields intact, plays wave 13 and captures the 14/∞ counter in `endless.png`.

## Gotchas

The campaign uses ordinary waves. Different prices or enemy timings can change this strategy's result. A simulated win does not establish that the victory dialog works.
