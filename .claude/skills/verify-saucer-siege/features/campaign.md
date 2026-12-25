# Campaign

`campaign` plays at up to 3× on a 390×844 touch screen, at the test origin or live game, in about six minutes.

- **Plan and recover.** On the bare address it builds Infantry at site 3, taps the footprint and checks that the squad stays in the ring (`footprint.png`). It aims at the weakest ship, undoes and repeats Demolition training, then pauses wave 1 and queues a hero move. The buttons must fit in `queued-move-320.png`, `queued-move-568.png` and `queued-move-390.png`. Reloading restores the squad, aim and credits from launch and drops the queued move.
- **Play waves 1 to 5.** It buys towers and squads from earned credits, takes the wave 3 upgrade (and any hero order offered between waves), and beats the Captain (`siege-boss-5.png`, `reward-5.png`).
- **Use every order.** From a saved wave 7 it merges two Marksman squads (`platoon.png`), sends fire at the research ship, frees a pinned defender (`pinned.png`), readies the nuke, cancels, then confirms (`nuke-confirm.png`), rebuilds (`nuke-rebuild.png`) and clears a contract for the pay its card named (`contract.png`, `contract-reward.png`).
- **Beat the great bosses.** Saved games open at waves 12, 20 and 30. Check the health bars in `siege-boss-12.png`, `siege-boss-20.png` and `siege-boss-30.png`, the rewards after the first two (`reward-12.png`, `reward-20.png`), and `evolved-tower.png` and `level-4-squad.png` bought with earned credits (level-5 UI upgrades are not driven).
- **Win.** `siege-victory.png` shows the medals. The victory survives a reload, and Keep going plays wave 31 (`keep-going.png`).
- **Change maps.** The map screen (`maps-before-bloom.png`) leads to a first wave on Spore Hollow and Ember Divide, and Vega Rift is still at wave 31 or 32 afterward (wave 31 is allowed to fall).
- **Lose and go back.** `retreat` defends with a single squad until the base falls, then returns to an earlier wave (`way-back.png`). It checks the shields and credits, reloads, and checks that the shared link stays short and the map and controls hold still when a wave starts.
- **Play offline.** [`offline`](offline.md) scores a kill in Veteran from the saved file with no web requests.
- **Speak a note.** `voice` opens Tell the makers at 390 and 320 px wide with a stand-in for the browser's speech recognition. It checks the button size, the spoken words in the message, the game shortcuts, closing while listening and a refused microphone. Inspect `voice-idle-*.png`, `voice-listening-*.png` and `voice-refused-*.png`. Real speech needs a real phone.

The share sheet, mini-boss waves (10, 15, 25), campaign sound/music toggles and a full Veteran run are untested. The saved games in `BEFORE` come from a simulated campaign (`node lab/siege-sim.cjs` shows which plans win). If a balance change makes one lose, take a new state from a current win instead of raising its credits. Each `wave-over` row in `actions.jsonl` records shields and credits.
