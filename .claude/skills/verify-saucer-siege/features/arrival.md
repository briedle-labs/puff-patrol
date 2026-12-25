# Arrive and come back

`arrival`:

- **Open the bare address.** It always opens the campaign. Someone who last played the tower game finds their Pulse in it. Blitz and remix links open and reload in the tower game, and leaving a remix returns to the campaign. A new player gets Vega Rift on Standard with no chooser. Opening Veteran passively changes nothing; interacting in the stage (or picking Veteran from the map screen) makes it the game that opens next. Check `first-visit.png`.
- **Tap an old link in an open tab.** Blitz and remix links switch a tab showing the campaign to the tower game. The Veteran squad is still there afterward.
- **Play a shared run.** Check the note in `shared-run-390x664.png`, `shared-run-390x844.png`, `shared-run-844x390.png`, `shared-run-568x320.png` and `shared-run-1366x768.png`. Recruiting and starting a wave must leave every stored value on the device unchanged. A broken link says so once in `unreadable-run.png`.
- **Open an old game.** The saves in `control.py` were made by the game before the maps shared one campaign. A wave 14 tower game opens on its map with the same towers, credits and shields, and its original value never changes (`earlier-towers.png`). A wave 4 hero game keeps its squads (`earlier-hero.png`). With both on one map, the map screen offers the second (`two-games.png`). A finished ten-wave game goes on at wave 11 with its medals (`earlier-win.png`), and a run sent back then still opens (`earlier-link.png`).
- **Turn the phone and check icons.** The `map-share` rows in `actions.jsonl` record how much of each screen the map covers (see [the battlefield](battlefield.md)), and the drive decodes the web manifest and 180/192/512 app icons.
- **Open a plain download.** It starts Standard offline (`plain-download.png`) and reaches Ember Divide from the map screen. The [workshop drive](offline.md) covers a remix.

The rules live at the top of `opening.js` and `node --test opening.test.cjs` checks their order. Test Add to Home Screen and the notch on a real iPhone. Desktop browsers report no safe area.
