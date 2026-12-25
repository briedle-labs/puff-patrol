# Download and remix

The first download needs a web origin.

`offline`:

- **Save both copies.** The main button and Make it yours must give identical files named Saucer Siege.html. The source link under Edit the code is checked too.
- **Play offline.** With networking off, the saved HTML scores a kill in [Veteran](campaign.md), opens the tower game, follows its Campaign link back to the same file, buys a Cannon and reaches wave 2. Check `offline-veteran.png` and `offline-wave.png`.
- **Edit the copy.** It sets starting gold to 500 and buys all four towers. Check 160 credits in `edited.png` and an empty list of offline web requests.

`workshop`:

- **Share a setup.** It uses Loaded, the sliders and a sector. Check the five editor sizes, `share.png` and `campaign-intact.png`. The link opens in a fresh context, where `friend.png` shows 500 credits, five shields, a four-kill charge and no inherited towers.
- **Remix an offline copy.** With the network blocked, `custom.html` reaches the hero campaign by its Campaign link and comes back there from Blitz. The drive then changes it to One hit, downloads `second-generation.html` and plays Mayhem from it. Check `offline-remix.png` and the empty list of web requests.

`team`:

- **Invite.** Share gives the game link. Build together gives the game first and the Cannon lab second, with all lines fitting inside the invitation box without vertical clipping. The `-wide` screenshots add letter spacing to stand in for wider system fonts. The lab shows Play full game, and the email draft link and team guide work.
- **Previews.** Each page names a different 1200 × 630 image. Check both `link-preview` entries. A messenger may cache an older one.
- **Cannon lab.** Compare `together-390.png` with `together-1366.png`. The lab and preset show the same Big bang radius. The standard Cannon hits five and a 240 px one hits twelve (241 px if Big bang is already 240 px). Online and downloaded versions both reach wave 2 with a 12-ship Swarm hit (check `Swarm bonus +20` in `blast-web.png` and `blast-file.png`).
- **Prompt.** Inspect `own-idea.png`. The single prompt includes only the selected idea, stops for playtesting and waits for a **publish** reply. A blank idea or the preset's existing radius disables the action.

No drive writes to the clipboard, sends an invitation or commits anything.

A plain copy opens like the bare address. A remix always opens the tower game, where its settings apply. The downloaded file omits the classic footer Download button (save another copy from Make it yours, or from More to play → Download in the campaign). Shared URLs carry only the four settings and an optional Cannon blast radius.

Chrome and Chromium use browser offline mode. Playwright WebKit rejects even local files in that mode, so its drive aborts every HTTP and HTTPS request instead. All engines fail if the game attempts a web request.
