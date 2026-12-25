# Swarm challenge

Each try starts a fresh classic tower game (`?campaign=classic`) with one Cannon on site 3, inside the first U-shaped bend, against the default 12 scouts. `swarm` covers three launches:

- **Start wave.** The fleet panel shows 12 Scouts before the first shot. Best shot is three (9 remaining in the fleet bar). Wave 2 opens with 108 credits, 20 shields and two incoming ship types.
- **Swarm button, then S.** Each shows five in one shot (7 remaining in the fleet bar), 128 credits and full shields.

Compare the combo and result images (check `Swarm bonus +20` in `swarm-result.png` and `s-result.png`). The bonus requires losing no shields (the leak-denial case is covered by `game.test.cjs`). A second tower can pick ships off before the Cannon fires.
