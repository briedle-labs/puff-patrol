# Arrive and come back

`arrival`:

- **Open the bare address.** It always opens the hero campaign, even for someone who last played Classic. `?campaign=classic` still opens their Pulse. Blitz and remix links open and reload in Classic, and leaving a remix returns to the Pulse. A new player gets Standard with no chooser. Looking at Veteran changes nothing. Recruiting there makes it the campaign that opens next. Check `first-visit.png`.
- **Tap an old link in an open tab.** Blitz and remix links switch a tab showing the campaign to Classic. The Veteran squad is still there afterward.
- **Play a shared run.** Check the note in `shared-run-390x664.png`, `shared-run-390x844.png`, `shared-run-844x390.png`, `shared-run-568x320.png` and `shared-run-1366x768.png`. Recruiting and starting a wave must leave every stored value on the device unchanged. A broken link says so once in `unreadable-run.png`.
- **Turn the phone.** The `map-share` rows in `actions.jsonl` record how much of each screen the map covers. See [the battlefield](battlefield.md).
- **Open a plain download.** It starts Standard offline. The [workshop drive](offline.md) covers a remix.

The rules live at the top of `experimental.js` and `node --test experimental.test.cjs` checks their order. Test Add to Home Screen and the notch on a real iPhone. Desktop browsers report no safe area.
