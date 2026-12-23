# Experimental campaign

`experimental` plays ten real-time waves at 3× on a 390×844 touch screen, at the test origin or live game.

- **Choose a campaign.** It buys a Classic Pulse, opens Experimental and picks Standard. Check both cards and the Classic save message in `campaigns.png`.
- **Plan and recover.** It recruits at site 3, aims at the weakest ship, undoes and repeats Demolition training, then pauses wave 1 and queues a hero move. Resume, speed, barrage and the menu must fit in `queued-move-320.png`, `queued-move-568.png` and `queued-move-390.png`. Reloading restores the squad, aim and credits from launch and drops the queued move.
- **Win Standard.** It spends earned credits on four squads, picks both hero orders and diverts fire to the wave 7 UFO. Inspect the upgrade cards in `alien-tech.png`, health meters in `siege-boss-5.png` and `siege-boss-10.png`, and the result in `siege-victory.png`. Each `wave-cleared` row in `actions.jsonl` records shields and credits.
- **Keep every save.** It reloads the victory, recruits in an empty Veteran campaign and returns to the original Classic Pulse and credits. `three-saves.png` shows Standard cleared and Veteran ready to resume wave 1.
- **Play offline.** [`offline`](offline.md) scores a kill in Veteran from the saved file with no web requests.

Barrages and a full Veteran run are untested. A mid-wave reload returns to the launch plan at 1×. Small price changes can delay a squad without failing the drive. If the defense falls after a balance change, inspect the last `wave-cleared` row before changing the purchase order.
