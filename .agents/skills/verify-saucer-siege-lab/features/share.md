# Share, retake and replay

`drive share` runs `hero` on desktop, then opens the link in a clean 390×844 touch context.

- **Share.** The dialog reads `1 timed input · Perfect (20/20 shields)` and its link ends with the page's own (`share-dialog.png`).
- **Open it fresh.** The toast reads `Loaded shared link · 1 timed input`, with `20/20` and an unchanged link (`friend-loaded.png`).
- **Retake by touch.** Clear inputs gives `18/20`. Move soldier and a tap on the bend give `20/20`. The chip and link must show the point logged in `board-tap` (`friend-retaken.png`).
- **Watch it.** At `4×`, the drive captures `friend-watching.png` mid-replay and verifies the replay ends at the CLI's duration (`run-friend.json`) with 20 shields, 0 ships left and `Perfect replay! All 20 shields saved` (`friend-replayed.png`).
- **No saves.** The shared link must never write local storage (`friend-storage` in the log).

One phone pixel spans about 2.5 board units, so the tap lands within 1 board unit of (252, 350)—currently (253, 351) on 390×844—and still holds all 20 shields. The drive does not check the clipboard behind `Link copied!` or press the native `Share…` button.
