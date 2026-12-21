# One-wave challenges

## Sub-features

Select a fleet, change kits, build a chain, beat a shared target, replay and return to a saved campaign.

## How to get to it (user POV)

Press Blitz or B, then pick a kit. Change kits with the button next to Start Blitz. During the wave, pause for the scoring rules. After a win, select Challenge a friend to get a score link.

## Driving it with control.py

Preconditions:

Use the unmodified game. Allow one real-time wave at 3×. The campaign save check requires browser storage.

- **Pick a kit.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive blitz` buys a Pulse, checks all three kit cards and both actions at five sizes, shuffles the fleet, chooses Meteor and switches to Glacier. Check `brief-320.png` and `brief-568.png` for fully visible buttons.
- **Beat a target.** The same drive opens course 120000 with 4,000 points to beat. It picks Voltage by keyboard and spends 540 credits on three level 3 Pulse towers. Check the multiplier in `chain.png`, the pause rules in `paused-blitz.png` and the winning score in `target-beaten.png`.
- **Share and replay.** Check that `score-link.png` includes the course number and score. Replay starts empty. The saved Pulse returns in `return-to-campaign.png`.
- **Measure combat.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive performance` replays the same 5,910-point Voltage run at three sizes and 3× speed. After reaching a 5× chain it samples five seconds of animation frame gaps and page mutations. Chrome and Chromium also record JavaScript time and layout count. Check each `combat-frames` row, `combat-390.png` and the final scores. The sample excludes screenshots and pauses.

For a comparison, run both versions on the same machine and browser with the same viewport, device scale and workload. Use `--root` to point the current drive at another checkout. Repeat and compare medians. Lower frame gaps indicate more regular browser callbacks. For a longer test with eight upgraded towers, run [Spore Hollow](sectors.md) and compare the wave 30 samples. These numbers depend on system load and do not measure a physical phone or guarantee a particular frame rate.

## Gotchas

The calendar rotates the daily course. A shared code always reproduces one fleet. Use the same game version for a score comparison. The drive checks the URL without writing to the system clipboard or sending a message.
