# Battle controls

A strike charges after 12 tower kills. Tap Orbital strike to hit the leader, or drag it onto the track, which slows the game until release.

`battle` checks help and sound once, then runs the wave 1 + wave 2 strike sequence twice:

- **Help and sound.** Muting on the first tap keeps audio asleep until unmuted; the guide opens and both sound labels appear.
- **Start and pause.** Wave 1 starts with Space and pauses with Space on the first run, then with the Pause and Resume buttons on the second. Paused battlefield pixels must stay identical.
- **Speed.** It taps through to 3× during wave 1 (leaving wave 2 with a full charge) and wraps back to 1× before wave 2.
- **Fire and restart.** A distant Pulse lets two wave-2 ships reach strike range. Q, then a tap on the second run, gives a direct hit and empties the charge. Restart from pause returns to wave 1.

`targeting` drags by mouse to empty ground, which must keep the charge. Inspect the target circle and count in `aim.png`, then the direct hit and empty charge in `hit.png`. Drag slow-motion is not measured automatically.

The target count is ships inside the blast. Strikes ignore armor, but ships with more than 48 hull can survive a base strike, so the check uses scouts. If repeating by hand, keep the browser in the foreground.
