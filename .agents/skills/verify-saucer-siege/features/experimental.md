# Experimental campaign

## Sub-features

Choose a difficulty, follow the first footprint, recruit and train squads, form a platoon, accept a contract, free a pinned squad, nuke the road, claim alien upgrades, beat two bosses, earn medals, share a result or a verdict and keep Classic, Standard and Veteran saves apart.

## How to get to it (user POV)

Open the bare link, or press Experimental in Classic and choose Standard or Veteran. Tap a + to recruit, then tap the squad to train it. Tap the ground to move the hero. Use the menu to tell the makers what you think, return to Classic or change difficulty.

## Driving it with control.py

Preconditions:

Use a fresh profile at the test origin or live game. The drive plays ten waves in real time at 3×, on a 390×844 touch screen.

- **Choose a campaign.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive experimental` buys a Classic Pulse, opens the chooser and picks Standard. Check both cards and the Classic save message in `campaigns.png`.
- **Plan and recover.** The same drive recruits at site 3, taps the footprint and checks that the squad stays in the ring (`footprint.png`). It aims at the weakest ship, undoes and repeats Demolition training, then pauses wave 1 and queues a move. Check that Resume, speed, barrage and the menu fit in `queued-move-320.png`, `queued-move-568.png` and `queued-move-390.png`. Reloading restores the squad, aim and credits from launch and drops the queued move.
- **Use every new order.** It merges two Marksman squads (`platoon-partners.png`, `platoon.png`), accepts the first contract (`contract.png`), walks the hero to a squad pinned in wave 5 and waits for the rescue note (`pinned.png`), and from wave 6 moves between the front and the rift (`rift-open.png`). In wave 8 it readies the nuke, cancels with a tap on the board, checks that no squad was lost and then confirms (`nuke-confirm.png`, `nuke-rebuild.png`).
- **Win Standard.** It meets the Titan's barrier with the marker's help, spends earned credits on squads at both ends of the road, picks both hero orders, fires barrages when they are ready, diverts fire to the wave 7 UFO and claims each upgrade. Inspect `alien-tech.png`, the health meters in `siege-boss-5.png` and `siege-boss-10.png`, and the medals and next goal in `siege-victory.png`. Each `wave-cleared` row in `actions.jsonl` records the shields and credits.
- **Keep every save.** It reloads the victory, recruits in an empty Veteran campaign and returns to the original Classic Pulse and credits. `three-saves.png` should show Standard cleared and Veteran ready to resume wave 1.
- **Lose and go back.** `drive retreat` defends with a single squad until the base falls, then takes the offer to return to an earlier wave (`way-back.png`). It checks the shields and credits against the ones that wave began with, reloads, and checks that the shared link stays short. It also checks that the squads hold still when a wave starts.
- **Play offline.** The [download drive](offline.md) scores a kill in Veteran from the saved file with no web requests.

## Gotchas

A reload during a wave returns to its launch plan and resets the speed to 1×. The purchase order waits for credits, so small price changes can delay a squad without failing the drive. If the defense falls after a balance change, inspect the last `wave-cleared` row before changing the order. Run `node lab/siege-sim.cjs` to see which plans still win. A pin lasts three seconds, so the drive starts wave 5 at 1× to reach it. The drives leave the share sheet and a full Veteran run untested.
