# Arrive and come back

## Sub-features

Open the campaign from a bare link, keep old links and saves working, play a shared run without touching your own and open a downloaded copy.

## How to get to it (user POV)

Tap a link in a message. A shared run opens with a note and a way back to your own campaign.

## Driving it with control.py

`uv run --script .agents/skills/verify-saucer-siege/control.py drive arrival` covers these in order.

- **Open the bare address.** A Classic player returns to their Pulse, even with no record of the last campaign. A new player gets Standard with no chooser. Looking at Veteran changes nothing. Recruiting there makes it the campaign that opens next. Check `first-visit.png`.
- **Tap an old link in an open tab.** Blitz and remix links switch a tab showing the campaign to Classic. The Veteran squad is still there afterward.
- **Play a shared run.** Check the note in `shared-run-390x664.png`, `shared-run-390x844.png`, `shared-run-844x390.png`, `shared-run-568x320.png` and `shared-run-1366x768.png`. Recruiting and starting a wave must leave every stored value on the device unchanged. A broken link says so once in `unreadable-run.png`.
- **Turn the phone.** The `landscape` rows in `actions.jsonl` record the board size.
- **Open a plain download.** It starts Standard offline. The [workshop drive](offline.md) covers a remix.

## Gotchas

The rules live at the top of `experimental.js` and `node --test experimental.test.cjs` checks their order. Test Add to Home Screen and the notch on a real iPhone. Desktop browsers report no safe area.
