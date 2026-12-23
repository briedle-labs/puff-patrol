# Experimental campaign

`experimental` plays ten real-time waves at 3× on a 390×844 touch screen, at the test origin or live game.

- **Choose a campaign.** It buys a Classic Pulse, opens Experimental and picks Standard. Check both cards and the Classic save message in `campaigns.png`.
- **Plan and recover.** It recruits at site 3, taps the footprint and checks that the squad stays in the ring (`footprint.png`). It aims at the weakest ship, undoes and repeats Demolition training, then pauses wave 1 and queues a hero move. Resume, speed, barrage and the menu must fit in `queued-move-320.png`, `queued-move-568.png` and `queued-move-390.png`. Reloading restores the squad, aim and credits from launch and drops the queued move.
- **Use every new order.** It merges two Marksman squads (`platoon-partners.png`, `platoon.png`), accepts a contract (`contract.png`), frees a pinned squad in wave 5 (`pinned.png`) and moves between the front and the rift from wave 6 (`rift-open.png`). In wave 8 it readies the nuke, cancels with a tap on the board, checks that no squad was lost and then confirms (`nuke-confirm.png`, `nuke-rebuild.png`).
- **Win Standard.** It spends earned credits at both ends of the road, picks both hero orders, fires barrages, diverts fire to the wave 7 UFO and claims each upgrade. Inspect `alien-tech.png`, the health meters in `siege-boss-5.png` and `siege-boss-10.png`, and the medals and next goal in `siege-victory.png`. Each `wave-cleared` row in `actions.jsonl` records shields and credits.
- **Keep every save.** It reloads the victory, recruits in an empty Veteran campaign and returns to the original Classic Pulse and credits. `three-saves.png` shows Standard cleared and Veteran ready to resume wave 1.
- **Lose and go back.** `retreat` defends with a single squad until the base falls, then returns to an earlier wave (`way-back.png`). It checks the shields and credits, reloads, and checks that the shared link stays short and the squads hold still when a wave starts.
- **Play offline.** [`offline`](offline.md) scores a kill in Veteran from the saved file with no web requests.

The share sheet and a full Veteran run are untested. A pin lasts three seconds, so wave 5 starts at 1×. A mid-wave reload returns to the launch plan at 1×. Small price changes can delay a squad without failing the drive. If the defense falls after a balance change, inspect the last `wave-cleared` row before changing the purchase order. `node lab/siege-sim.cjs` shows which plans still win.
