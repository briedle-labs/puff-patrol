# Download and remix

## Sub-features

Save a complete game, play offline and change the starting credits in a copy.

## How to get to it (user POV)

Open the hosted game. Choose Download game under the map or open Make it yours and use the download there.

## Driving it with control.py

Preconditions:

Both paths require a web origin. Start with the unmodified 150-credit game.

- **Save both copies.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive offline` downloads both files, checks the source link and compares the bytes. The browser should suggest Xeno Watch.html.
- **Play offline.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive offline` switches off networking, opens the saved HTML, buys a Cannon and reaches wave 2. Check `offline-wave.png`.
- **Edit the copy.** `uv run --script .agents/skills/verify-xeno-watch/control.py drive offline` changes the starting gold to 500 and buys all four towers. Check 160 credits in `edited.png` and an empty list of offline web requests.

## Gotchas

The file itself omits the download button. Links to GitHub require a connection. Only the downloaded game and its local edit are tested offline.

Chrome uses browser offline mode. Playwright WebKit rejects even local files in that mode, so its drive aborts every HTTP and HTTPS request instead. Both fail if the game attempts a web request.
