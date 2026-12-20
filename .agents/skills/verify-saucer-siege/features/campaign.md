# Campaign and endless play

## Sub-features

Undo a purchase, reload a wave, retry a loss, scout fleets, evolve towers, finish 30 waves and carry the defense forward.

## How to get to it (user POV)

Use Start wave. Pick technology after waves 3, 6 and 9. Tap the incoming ships for tactics. Time slows when a boss shields itself. Tap Break barrier or the blue boss meter to fire. After wave 12, tap a level 3 tower and choose Evolve. After wave 20, upgrade an evolved tower to level 5. Choose Retry wave after defeat or Continue in endless mode after victory.

## Driving it with control.py

Preconditions:

Use the original fleet and economy. Allow several minutes for real-time play at 3×.

- **Save and undo.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive checkpoint` undoes a sale, upgrade and build. It reloads Spore Hollow mid-wave and after clearing it. Inspect `can-undo.png`, `restored-plan.png` and `saved.png` for reachable controls, preserved purchases and the wave 2 save message. After wave 3, check that the deferred tech button leaves site 3 reachable in `deferred.png`.
- **Lose and retry.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive campaign` leaves a single Pulse at site 2 until the base falls. Check `loss.png`, the restored balance and shields in `retry.png`, and then a fresh start from Pause.
- **Choose tech.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive research` checks all three cards in five window sizes. Decide later, reopen and press 3. Reload and look for Power cells in `loadout.png` and the eight-kill charge in `battery.png`.
- **Defend Vega Rift.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive campaign` buys seven towers with earned credits, upgrades them and chooses Frost shells, Shatter and Overdrive. Inspect the Mothership health meter in `boss-12.png` and the rewards in `unlocked-12.png` and `unlocked-20.png`. Check both paths in `paths-cannon-2.png`, incoming foes in `scout-30.png`, the second free strike in `barrier-30-2.png` and boosted towers after both of the Titan's barriers in `overdrive-30-1.png` and `overdrive-30-2.png`. Wave 30 ends in Sector secured.
- **Keep playing.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive campaign` selects endless mode with shields intact, plays wave 31 and captures the 32/∞ counter in `endless.png`. Check that the stars and 31 cleared waves survive a refresh in `record.png`.

## Gotchas

File storage varies by browser. Use the test origin or live game to check reloads. The campaign uses ordinary waves. Different prices or enemy timings can change this strategy's result. A simulated win does not establish that the victory dialog works.
