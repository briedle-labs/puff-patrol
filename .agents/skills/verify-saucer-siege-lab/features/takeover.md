# Soldier takeover

`drive hero` uses the mouse on a fresh 1366×900 page.

- The preset reads `Leaked` and `18/20` (`hero-idle.png`).
- **Move soldier**, then a click on the road bend below and left of the Tesla, board point (252, 350), lists `0.0s Move (252, 350)` and changes the verdict to `Perfect defense` and `20/20` (`hero-moved.png`).
- The link holds exactly `[{frame: 0, kind: "move", x: 252, y: 350}]`.
- `node lab/cli.cjs run <link>` matches the page's shields, kills and spend (`run-page.json`).

In Build mode the `#pads` overlay covers the whole map and intercepts map clicks; Move mode turns off pointer events on `#pads` so taps reach `#scene`. Chrome reports whole CSS pixels, so aim at a pixel. A fractional click at the ideal point records (252, 349).
