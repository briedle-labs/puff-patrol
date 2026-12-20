# Tower workshop

## Sub-features

Build from the shop or map, cancel a selection, raise a tower's level and reclaim credits.

## How to get to it (user POV)

Try starting without a tower, then select a card or an empty +. Alternatively drag a card to a +. Tap a built tower to see Upgrade and Sell.

## Driving it with control.py

Preconditions:

Start with the default 150 credits and empty sites.

- **Drag and rotate.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive placement` cancels one drag before buying a Cannon in landscape. Inspect the orange preview circle in `drag-pad2.png`. The same Swarm must finish with 128 credits after rotating to portrait. Chrome then drags a Pulse with a simulated finger and checks the 68-credit balance. WebKit covers the mouse drag and tap path.

- **Try Start wave and keys 1–4.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive towers` checks the build reminder, selects each card by number and uses Escape to cancel.
- **Choose a card first.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive towers` taps Pulse and site 1, then upgrades it. The portrait shows level 2 and 30 credits remain in `upgrade.png`.
- **Choose a site first.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive towers` sells that tower for 90, then taps site 1 and Cannon. The same site now holds a level 1 Cannon with 30 credits left in `rebuild.png`.

## Gotchas

A third Pulse level costs 60. The remaining 30 credits cannot buy it. Use the sell button to finish the second build.
