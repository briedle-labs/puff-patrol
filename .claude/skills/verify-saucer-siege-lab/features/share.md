# Share, retake and replay

## Sub-features

The Share dialog and its link, opening that link in a clean profile, touch control on a phone layout, Clear inputs, playback speed, Watch replay through to the end, and the end-of-wave callout. A shared link must never write local storage.

## How to get to it (user POV)

After holding the drill, press **Share**. The dialog reads `… · 1 timed input · Perfect (20/20 shields)` and shows a `lab.html#lab=…` link. A friend opens the link on a phone and sees the same 20/20 challenge, with the toast `Loaded shared link · 1 timed input`. They clear the order, tap Move soldier, tap the bend, set the speed to 4× and press **Watch replay**.

## Driving it with control.py

Preconditions: the `hero` journey runs first in a desktop context. The friend uses a second, clean context at 390×844 with touch and mobile emulation.

- **Share.** `uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive share` clicks `#shareBtn`, expects `#shareDialog` to be visible with the summary above, and checks that `#shareUrl` ends with the page's own link (`share-dialog.png`).
- **Open it fresh.** The friend's context loads the link. The drive expects the `#toast` text, `20/20`, and an address-bar link identical to the one sent (`friend-loaded.png`).
- **Retake by touch.** The drive taps `#clearActionsBtn` and expects `18/20`. It taps `#modeMove` and then the bend on `#scene`, and expects `20/20`. The recorded order is the pixel's board point, so the chip and the link must show the point logged in `board-tap` (`friend-retaken.png`).
- **Watch it.** The drive taps `#speedBtn` twice to reach `4×`, then taps `#playBtn`, and `#playLabel` reads `Pause`. At the end, `#playLabel` reads `Replay` and `#timeReadout` reads `<end> / <end>`, where the end is the CLI's frame count. `#liveShields` must be `20`, `#liveLeft` `0`, and `#callout` `Perfect replay! All 20 shields saved` (`friend-watching.png`, `friend-replayed.png`).
- **No saves.** The friend context's `storage_state()` must show no local storage (`friend-storage` in the log).

## Gotchas

On a phone one CSS pixel spans about 2.5 board units. The touch tap records (253, 351), not (252, 350), and still holds all 20 shields. The drive does not read the clipboard: the `Link copied!` feedback is copy only. It never presses the native `Share…` button.
