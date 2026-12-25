# One-wave challenges

`blitz` needs browser storage:

- **Pick a kit.** It buys a Pulse, checks three kit cards and both actions at five sizes, shuffles the fleet, chooses Meteor and switches to Glacier. Buttons must be fully visible in `brief-320.png` and `brief-568.png`.
- **Beat a target.** It opens course 120000 with 4,000 points to beat, picks Voltage by keyboard and spends 540 credits on three level 3 Pulse towers. Check the multiplier in `chain.png`, the rules in `paused-blitz.png` and the winning score in `target-beaten.png`.
- **Share and replay.** `score-link.png` includes the course number and score. Replay starts empty. The saved Pulse returns in `return-to-campaign.png`.
- **Return to the hero.** Blitz opened from the hero campaign's More to play goes back there, by Back to campaign and by the browser's Back. Check `return-to-hero.png`. Blitz opened in the tower game returns to the tower game.

`performance` replays one 5,910-point Voltage run at three sizes and 3×. From a 5× chain it samples five seconds of frame gaps and page mutations, excluding screenshots and pauses. Chrome and Chromium add JavaScript time and layout count. Check each `combat-frames` row, `combat-390.png` and the final scores.

To compare versions, use `--root` with the same drive, machine, browser, viewport, device scale and workload. Repeat and compare medians. Lower frame gaps are better. For a longer test with eight upgraded towers, compare the wave 30 samples from [Spore Hollow](sectors.md). Results vary with system load and don't measure a physical phone or guarantee a frame rate.

The daily course rotates by calendar. A shared code always gives the same fleet, but compare scores only on the same game version.
