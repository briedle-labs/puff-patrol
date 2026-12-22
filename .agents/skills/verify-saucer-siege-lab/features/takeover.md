# Soldier takeover

## Sub-features

The Hero Drill preset, the Move soldier mode, a tap on the map that records a timed order, the Timed inputs list, the instant verdict, and the `#lab=` link in the address bar.

## How to get to it (user POV)

Open `lab.html`. The drill is wave 5 plus a Blink, with a Level 2 Tesla on pad 2. Left alone, the Blink leaks and the verdict reads `Leaked · 18/20`. Choose **Move soldier** and tap the road bend just below and left of the Tesla, at board point (252, 350). The Timed inputs list shows `0.0s Move (252, 350)`, and the verdict changes to `Perfect defense · 20/20`.

## Driving it with control.py

Preconditions: a fresh page with no link (it loads the preset), desktop viewport 1366×900, mouse input.

- **See the leak.** `uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive hero` expects `#verdictBadge` `Leaked` and `#verdictShields` `18/20` (`hero-idle.png`).
- **Order the soldier.** The drive clicks `#modeMove`, checks `aria-pressed="true"`, and clicks `#scene` at the whole pixel that maps to (252, 350). The `board-tap` log entry records the client pixel and the board point.
- **See the hold.** It expects `#actionsList button` `0.0s Move (252, 350)`, `Perfect defense` and `20/20` (`hero-moved.png`). The decoded link holds exactly `[{frame: 0, kind: "move", x: 252, y: 350}]`.
- **Agree with the CLI.** `node lab/cli.cjs run <link>` must report the same shields, kills and spend that the verdict chips show (`run-page.json`).

## Gotchas

In Build mode the pad buttons cover the map. On a phone, the Tesla's pad button covers the bend. Move mode turns off pointer events on `#pads`. Chrome reports clicks in whole CSS pixels, so the drive aims at a pixel rather than a fractional point. A fractional click at the ideal point records (252, 349).
