# Tower workshop

## Sub-features

Build from the shop or map, cancel a selection, raise a tower's level and reclaim credits.

## How to get to it (user POV)

Try starting without a tower, then select a card or an empty +. Alternatively drag a card to a +. Tap a built tower to upgrade, sell or choose First, Last or Weakest. Each tower remembers its own priority.

## Driving it with control.py

Preconditions:

Start with the default 150 credits and empty sites.

- **Find your towers.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive visibility` uses the Loaded preset and places all four tower types. Compare `defense-1366.png`, `defense-390.png`, `defense-568.png` and `defense-1852.png`. Level numbers, tower colors, ships and the route should stand out against the terrain. It compares each built tower with its empty site in a 100-unit square after the build animation ends. A solid background alone cannot pass this check. It taps the outer part of each platform on desktop and phone, then clears wave 1.
- **Drag and rotate.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive placement` cancels one drag before buying a Cannon in landscape. Inspect the orange preview circle in `drag-pad2.png`. The same Swarm must finish with 128 credits after rotating to portrait. Chrome or Chromium then drags a Pulse with a simulated finger and checks the 68-credit balance. WebKit covers the mouse drag and tap path.

- **Try Start wave and keys 1–4.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive towers` checks the build reminder, selects each card by number and uses Escape to cancel.
- **Try a different target.** The same drive builds a Pulse on site 1, chooses Last, then Weakest, undoes the last choice and upgrades. Check for Last, level 2 and 30 credits in `upgrade.png`. The `checkpoint` drive changes aim during combat and reloads to check that the launch priority returns.
- **Choose a site first.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive towers` sells that tower for 90, then taps site 1 and Cannon. The same site now holds a level 1 Cannon with 30 credits left in `rebuild.png`.

## Gotchas

A third Pulse level costs 60. The remaining 30 credits cannot buy it. Use the sell button to finish the second build.
