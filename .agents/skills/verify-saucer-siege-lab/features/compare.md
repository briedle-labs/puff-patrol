# Compare a single change

## Sub-features

Pin two setups, compare their shields at equal cost, load each saved setup and clear the comparison.

## How to get to it (user POV)

Open the default Hero Drill in the Lab. Press **Pin**, move the soldier to the bend as in [Soldier takeover](takeover.md), then press **Pin** again. Open **Compare**. The first setup lost two shields. Load that setup. Now the saved move is worth two extra shields. Load the move again and clear all pins.

## Driving it with control.py

Run `uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive compare`. It checks both differences, the two restored URL fragments and the cost from independent CLI runs. Look for `compare-moving.png`, `compare-idle.png` and `compare-cleared.png` in the evidence folder.

## Gotchas

Pins are newest first. A card's shield count is absolute. Its signed difference is relative to the current setup, so it changes when you load the other card. Pins last only while the page stays open.
