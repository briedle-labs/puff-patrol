# Sector missions

## Sub-features

Choose among three routes, switch during a run, see star goals, fight carriers and protect two entrances.

## How to get to it (user POV)

Pick a preview before placing a tower. Open Maps beside Wave or press M to switch later. Choose Spore Hollow or Ember Divide. Pause to check the goals. After winning, check the stars and select the next available sector.

## Driving it with control.py

Preconditions:

Start in Vega Rift with a fresh profile. The two longer journeys play each wave in real time at 3× and spend only the available credits.

- **Start playing.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive guide` checks all three previews on six screens. Inspect `intro-1852.png` and `intro-390.png`. The guide opens only on request. Follow `guide.png`, `place.png`, `launch.png` and `first-clear.png` through the first win. Canceling a change must preserve the Cannon.
- **Switch sectors.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive sectors` checks three cards on four screens. Canceling a mid-wave switch keeps the Cannon. Confirming opens Ember Divide. Inspect the ships in `twin-portals.png` and check that Restart game stays there through a reload. In `restore-map.png`, Spore Hollow offers to resume wave 1 with the same Cannon. Check that switching to Vega Rift after the wave, building there and reloading leaves the wave 2 credits and towers intact in `resume-map.png`.
- **Play Spore Hollow.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive bloom` looks for a drone count on wave 4, uses the four evolution menus, defeats all three bosses, checks the victory stars and advances to Ember Divide. Inspect `hatch.png`, `unlocked-12.png` and `after-30.png`. The `spore-hollow-titan` row in `actions.jsonl` measures five seconds of combat from the appearance of the final boss at 3× speed, with the eight towers earned during the run. Compare the same scenario on the same browser and hardware. The drive still checks both barrier breaks and victory.
- **Play Ember Divide.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive ember` defends both lanes on an 844×390 screen. Check tower placement, the Regent meter in `boss-20.png`, both Overdrive strikes on the Titan and the final goals. Every victory button should be visible without scrolling.

## Gotchas

Carriers add ships when they burst, so the count can increase. The second portal shares the base. The health of escaping ships has no effect on shield damage.
