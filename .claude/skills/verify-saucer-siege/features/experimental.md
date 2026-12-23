# Experimental campaign

## Sub-features

Choose a difficulty, recruit and train squads, set their aim, move the hero, pause to give orders, intercept a UFO, beat two bosses and keep Classic, Standard and Veteran saves apart.

## How to get to it (user POV)

Press Experimental in the main game and choose Standard or Veteran. Tap a + to recruit, then tap the squad to train it. Tap the ground to move the hero. Use the menu to return to Classic or change difficulty.

## Driving it with control.py

Preconditions:

Use a fresh profile at the test origin or live game. The drive plays ten waves in real time at 3×, on a 390×844 touch screen.

- **Choose a campaign.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive experimental` buys a Classic Pulse, opens the chooser and picks Standard. Check both cards and the Classic save message in `campaigns.png`.
- **Plan and recover.** The same drive recruits at site 3, aims at the weakest ship, undoes and repeats Demolition training, then pauses wave 1 and queues a move. Check that Resume, speed, barrage and the menu fit in `queued-move-320.png`, `queued-move-568.png` and `queued-move-390.png`. Reloading restores the squad, aim and credits from launch and drops the queued move.
- **Win Standard.** It spends earned credits on six squads, two of them behind the rift that opens at wave 6, picks both hero orders, diverts fire to the wave 7 UFO and claims the first upgrade offered. Inspect the upgrade cards in `alien-tech.png`, the health meters in `siege-boss-5.png` and `siege-boss-10.png`, and the result in `siege-victory.png`. Each `wave-cleared` row in `actions.jsonl` records the shields and credits.
- **Keep every save.** It reloads the victory, recruits in an empty Veteran campaign and returns to the original Classic Pulse and credits. `three-saves.png` should show Standard cleared and Veteran ready to resume wave 1.
- **Play offline.** The [download drive](offline.md) scores a kill in Veteran from the saved file with no web requests.

## Gotchas

A reload during a wave returns to its launch plan and resets the speed to 1×. The purchase order waits for credits, so small price changes can delay a squad without failing the drive. If the defense falls after a balance change, inspect the last `wave-cleared` row before changing the order. Run `node lab/siege-sim.cjs` to see which plans still win. This drive leaves barrages and a full Veteran run untested.
