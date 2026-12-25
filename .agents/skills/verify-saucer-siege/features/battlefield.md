# The battlefield

`battlefield` plays with one squad while it turns and resizes the screen. `arrival` repeats the size check on a loaded campaign.

- **The map is the screen.** `SHARES` in `control.py` holds the least share of nine screens the 900 by 576 map may cover, with nothing selected. Painted ground around it doesn't count. Raise a number when the map grows. Lowering one gives space back to the panels, so treat it as a regression.
- **Upright.** The map turns a quarter, and the controls keep at most 140 pixels of height. `upright-planning.png` and `upright-battle.png` must show ground to every edge, with nothing over the road, a site, the gate or the base.
- **Sheets.** Four sites (the three lowest—sites 8, 9 and 10—plus upper site 4; top-most site 1 is untested) open their orders in at most 42% of a 664 pixel screen without scrolling, with the site still in sight. A tap that lands while the map slides picks the site under the finger. Tapping the map closes the sheet without moving the hero. Check `upright-recruit.png`, `upright-squad.png` and `upright-briefing.png`.
- **Turning.** The fight keeps running through five sizes in the `turned-*.png` files. Down on the keyboard walks down the screen, and the save keeps wide coordinates.
- **Dock.** At 1366x768 the defenders hold still when a wave starts.

A dock under 230 pixels, on a small phone held sideways, keeps only the buttons and slides its panel out over the map (the slide-out drawer itself is not opened by `battlefield`). Real notches and frame rates need a phone.
