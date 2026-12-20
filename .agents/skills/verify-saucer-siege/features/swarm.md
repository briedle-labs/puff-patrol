# Swarm challenge

## Sub-features

Choose a tighter fleet for one wave, score a multikill and earn a perfect-wave reward.

## How to get to it (user POV)

Place one Cannon on site 3, inside the first U-shaped bend. Select Start wave for the normal round or Swarm for closer groups. S also launches a swarm.

## Driving it with control.py

Preconditions:

Use a fresh game for each try. Keep the default 12 scouts, spacing and prices.

- **Play a normal wave.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive swarm` starts the regular wave and opens the fleet panel before the first shot. It should show 12 Scouts remaining. After resuming, check a best shot of three. Wave 2 shows 108 credits and 20 shields.
- **Try Swarm and S.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive swarm` repeats the setup using both ways to launch a swarm. Each should show five in one shot, 128 credits and full shields. Compare the combo and result images.

## Gotchas

A second tower can pick ships off before the Cannon fires. Finish without losing a shield to collect the bonus. Reset the game before switching approaches.
