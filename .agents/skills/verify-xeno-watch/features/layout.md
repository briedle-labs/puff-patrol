# Board layout

## Sub-features

See the map, controls and download together, with ten reachable build sites.

## How to get to it (user POV)

Open the game in a wide, nearly square or phone window.

## Driving it with control.py

Preconditions:

The app has its initial HUD and four available towers.

- **Resize the window.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive layout` cycles through eight sizes from 320×640 to 1852×1708. Check each layout PNG for a clear map, readable fleet counts, and unobstructed actions.
- **Inspect the board.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive layout` checks that every pad center is clickable and the map retains its proportions. The nearly square windows should put the towers below the board. The control panel stays to the right on wide screens.

## Gotchas

Viewport dimensions are CSS pixels. Browser zoom can change the layout. The local drive loads the same files at a test origin to include Download game.
