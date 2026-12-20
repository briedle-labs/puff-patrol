# Board layout

## Sub-features

See the map, controls and download together, with ten reachable build sites.

## How to get to it (user POV)

Open the game in a wide, nearly square or phone window.

## Driving it with control.py

Preconditions:

The app has its initial HUD and four available towers.

- **Resize the window.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive layout` covers short landscape, portrait, tablet, nearly square and wide windows. Check the layout PNGs for a Maps button beside the wave counter, readable fleet counts, unobstructed actions and at least 32 CSS pixels on the main play buttons. In phone landscape the three icons below the board open Download game, Share and Make it yours.
- **Inspect the board.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive layout` checks that every pad center is clickable and the map retains its proportions. The nearly square windows should put the towers below the board. The control panel stays to the right on wide screens.

## Gotchas

Viewport dimensions are CSS pixels. Browser zoom can change the layout. The local drive loads the same files at a test origin to include Download game.
