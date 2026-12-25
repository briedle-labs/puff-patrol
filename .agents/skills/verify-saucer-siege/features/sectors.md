# Sector missions

Previews appear before the first tower. Later, switch with Maps or M. `bloom` and `ember` play all waves in real time at 3× and spend only earned credits.

- **Start playing.** `guide` checks all three previews on six screens. Inspect `intro-1852.png` and `intro-390.png`. The guide opens only on request. Check `guide.png`, `place.png`, `launch.png` and `first-clear.png` through the first win. Canceling a change must preserve the Cannon.
- **Switch sectors.** `sectors` checks three cards on four screens.
  - Canceling a mid-wave switch keeps the Cannon. Confirming opens Ember Divide, and Restart game stays there through a reload. Inspect the ships in `twin-portals.png`.
  - In `restore-map.png`, Spore Hollow offers to resume wave 1 with the same Cannon.
  - After the wave, switching to Vega Rift, building there and reloading leaves the wave 2 credits and towers intact in `resume-map.png`.
- **Play Spore Hollow.** `bloom` looks for a drone count on wave 4, uses the four evolution menus, breaks every boss barrier, checks the victory stars and advances to Ember Divide. Inspect `hatch.png`, `unlocked-12.png` and `after-30.png`. The `spore-hollow-titan` row in `actions.jsonl` samples five seconds from the final boss's appearance, with eight towers. Compare it only on the same browser and hardware.
- **Play Ember Divide.** `ember` defends both lanes at 844×390. Before each boss wave, the lone boss icon must stand at the portal that boss then uses (the lower one on wave 20, in `incoming-20.png`). Check tower placement, the Regent meter in `boss-20.png`, both Overdrive strikes on the Titan and the final goals. Every victory button should be visible without scrolling.

Carriers add ships when they burst, so the count can rise. Both portals share one base. An escaping ship's health doesn't affect shield damage.
