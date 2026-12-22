# Missions and target practice

## Select a mission

From the Lab, tap **Missions**. Each poster starts a mission. **Tactics** reveals spoilers. Run `uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive missions` to compare the displayed shield counts and replay links with `node lab/cli.cjs missions`. The drive keeps one screenshot per dialog and the CLI output.

## Change one tower's aim

Under **Target practice**, open **Wave 8**. A level 2 Cannon on pad 9 has already used all 180 credits. Change its target and watch the verdict. Run `uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive aim` to check First, Weakest and Last against the same 52 ships. The expected shields are 0, 10 and 20 respectively. The drive checks a fresh profile can reopen the successful link and see Last selected when it taps the Cannon.

## Play the battles by hand

The automated picker checks end at the Watch links. When changing a mission, play it in a fresh tab and compare its final replay link with `node lab/cli.cjs run "<full published replay URL>"`. Use the game's buttons and tap the map.

- In Bonus mothership, let it pass once. Retry, tap the flyover, return fire to the road, then finish the intercept. Check the wave pauses for the upgrade and resumes with the chosen tech. Watch the link in a new tab and compare shields, method and upgrade.
- In Field command, rally a tower and earn rank. Make both skill picks, try a barrage, then retry a wave. Check that it restores the rank and skills held at the start of that wave. In a replay, tap the map to take over. Check the new link drops the original future orders and includes your move.

Keep the campaign save intact. Record the device size, inputs, final score and any controls that could not be reached.
