# Battle controls

## Sub-features

Read help, toggle sound, run or pause a wave, change speed and time an orbital strike.

## How to get to it (user POV)

Choose the question mark or speaker at the top. Place a Cannon by the entry and start. Use the pause and speed controls. After 12 tower kills, look for a target count beside Orbital strike.

Tap to hit the leader, or drag from Orbital strike onto the track. The game slows down until you release.

## Driving it with control.py

Preconditions:

Use the first two default waves. Keep the browser session in the foreground if repeating by hand.

- **Open help and toggle sound.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive battle` checks the guide and both sound labels.
- **Start and pause.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive battle` starts via Space. It tests Space to pause and resume, then the pause and Resume buttons on a second run. The paused battlefield pixels must stay identical.
- **Change speed.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive battle` taps through 2× and 3× for the first wave, then returns to 1×. Wave 2 should have a full charge.
- **Fire, then restart.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive battle` sells the Cannon and places a distant Pulse to let two ships reach strike range. Q on the first run and a tap on the second produce a direct hit and empty the charge. Restart from pause returns to wave 1.
- **Aim by hand.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive targeting` drags to empty ground and checks that the charge survives. Inspect the target circle and count in `aim.png`, then the direct hit and depleted charge in `hit.png`.

## Gotchas

The target count measures ships inside the blast. Armored ships can survive. The direct-hit check uses scouts.
