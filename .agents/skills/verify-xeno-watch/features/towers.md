# Tower workshop

## Sub-features

Build from the shop or map, cancel a selection, raise a tower's level and reclaim credits.

## How to get to it (user POV)

Try starting without a tower, then select one of the cards or an empty +. Tap a built tower to see Upgrade and Sell.

## Driving it with control.py

Preconditions:

Start with the default 150 credits and empty sites.

- **Try Start wave and keys 1–4.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive towers` checks the build reminder, selects each card by number and uses Escape to cancel.
- **Choose a card first.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive towers` taps Pulse and site 1, then upgrades it. The portrait shows level 2 and 30 credits remain in `upgrade.png`.
- **Choose a site first.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive towers` sells that tower for 90, then taps site 1 and Cannon. The same site now holds a level 1 Cannon with 30 credits left in `rebuild.png`.

## Gotchas

A third Pulse level costs 60. The remaining 30 credits cannot buy it. Use the sell button to finish the second build.
