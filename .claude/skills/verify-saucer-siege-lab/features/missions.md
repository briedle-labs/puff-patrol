# Missions and target practice

## Select a mission

`drive missions` compares the shield counts and replay links under each mission's **Tactics** with `node lab/cli.cjs missions`.

## Change one tower's aim

`drive aim` opens **Target practice** > **Wave 8**: a level 2 Cannon on pad 9, all 180 credits spent, 52 ships. Expected shields: First 0, Weakest 10, Last 20. A fresh profile must reopen the Last link and show Last selected on the Cannon. Target practice also offers `#aim=6` (Weakest 20/20) and `#aim=9` (First 20/20), which are not yet driven automatically.

## Play the battles by hand

The drives stop at the Watch links. When changing a mission, play it in a fresh tab with the game's buttons and map taps. Compare its final replay link with `node lab/cli.cjs run "<full published replay URL>"` (when testing locally, swap the local origin to `https://briedle-labs.github.io/saucer-siege/`).

- **Bonus mothership.** Let it pass once. Retry, tap the flyover, return fire to the road, then finish the intercept. The wave must pause for the upgrade and resume with the chosen tech. Watch the link in a new tab and compare shields, mothership outcome / diverted shots and upgrade.
- **Field command.** Rally a tower, earn rank, make both skill picks and try a barrage. Retrying a wave must restore the rank and skills held at its start. Tap the map in a replay to take over. The new link must drop the original future orders and include your move.

Keep the campaign save intact. Record the device size, inputs, final score and any controls you could not reach.
