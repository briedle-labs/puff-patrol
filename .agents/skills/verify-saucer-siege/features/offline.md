# Download and remix

## Sub-features

Save a complete game, play offline, edit a rule in the copy, try a preset and share settings with a fresh browser.

## How to get to it (user POV)

Open the hosted game. Choose Download game under the map or open Make it yours and use the download there. To change a rule, choose a preset, a sector or a slider. Use Play remix to start, Share link to get the URL, or Save remix to export a new game.

## Driving it with control.py

Preconditions:

Use a web origin for the first download. Start with the unmodified 150-credit game.

- **Save both copies.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive offline` downloads both files, checks the source link under Edit the code and compares the bytes. The browser should suggest Saucer Siege.html.
- **Play offline.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive offline` switches off networking, opens the saved HTML in Classic, scores a kill in [Veteran](experimental.md), returns to Classic, buys a Cannon and reaches wave 2. Check `offline-veteran.png` and `offline-wave.png`.
- **Edit the copy.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive offline` changes the starting gold to 500 and buys all four towers. Check 160 credits in `edited.png` and an empty list of offline web requests.

- **Share a setup.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive workshop` uses Loaded, the sliders and a sector selection. Check the five editor sizes, `share.png` and `campaign-intact.png`. In `friend.png`, the new browser should show 500 credits, five shields, a four-kill charge and no inherited towers. The drive opens the displayed link in a fresh context without writing to the system clipboard.
- **Remix an offline copy.** The workshop drive blocks the network and opens `custom.html`, changes it to One hit and downloads `second-generation.html`. It then plays Mayhem from that file. Check `offline-remix.png` and the empty list of web requests.

- **Build together.** `uv run --script .agents/skills/verify-saucer-siege/control.py drive team` checks that Share opens with the game link, Build together sends the game first and the Cannon lab second, and the lab has a visible Play full game button. It also checks the email draft link and team guide. Each page names a different 1200 × 630 preview image. Check both `link-preview` entries. A messenger may keep an older preview in its cache. Compare `together-390.png` with `together-1366.png`. Check the same Big bang radius appears in the lab and preset. Fire the standard Cannon and a 240 px version (241 px if Big bang is already 240 px). Check for five hits and twelve hits respectively. Both the online and downloaded versions should reach wave 2 with a 12-ship Swarm bonus. Inspect `own-idea.png`. The single prompt should include only the selected idea, stop for playtesting and wait for a **publish** reply. A blank idea or the preset’s existing radius disables the action. The drive checks the text and GitHub editor link without writing to the clipboard, sending an invitation or committing anything.

## Gotchas

A plain copy opens like the bare address. A remix always opens Classic, where its settings apply. The file omits the main Download button. To save another copy, use Make it yours. Links to GitHub require a connection. Shared URLs carry the four settings and an optional Cannon blast radius. Other code edits travel with the file.

Chrome and Chromium use browser offline mode. Playwright WebKit rejects even local files in that mode, so its drive aborts every HTTP and HTTPS request instead. All engines fail if the game attempts a web request.
