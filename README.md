# Xeno Watch

[Play in your browser](https://briedle-labs.github.io/puff-patrol/) · [Download source ZIP](https://github.com/briedle-labs/puff-patrol/archive/refs/heads/main.zip)

Defend Vega Rift from 12 waves of alien ships. Place a Pulse tower near the first bend and a Cannon around the next turn. Spend credits to upgrade your defenses before the mothership arrives. If it reaches your base, it drains all 20 shields.

Charge **Orbital strike** with 12 tower kills. Fire it when a group rounds a bend to catch ships on both sides of the turn. After wave 12, **Continue in endless mode** keeps your towers and shields. Each new fleet gains another 30% of its base health.

## A one-tower challenge

Can you get **five ships in one shot** and finish the first wave with **all 20 shields**? Place a single Cannon and choose **Swarm**. Try a different bend if you get four.

Swarm sends the same ships closer together. A perfect wave with a five-ship shot earns 20 extra credits. The challenge is optional on each wave. **Start wave** keeps the usual spacing.

## Play offline

Choose **Download game** under the [map](https://briedle-labs.github.io/puff-patrol/). Double-click **Xeno Watch.html** to start a fresh game in your browser. The file includes the code, artwork, sounds, and font. You can play and edit it offline without a GitHub account.

## Try your first change

1. Open the saved HTML file in a text editor.
2. Search for `const RULES`. Change the first `gold` value to `500` and save.
3. Refresh your local game. You now have 500 credits. Build one of each tower before the first wave.

Want to experiment with Swarm? Find `swarm` in the rules and change `gapScale` from `0.5` to `0.8`. That gives your tower more time between ships, but makes it harder to catch five in one blast.

Try another edit. In the first row of `waves`, change `'red'` to `'yellow'`. Refresh the game and watch how much faster the first wave moves.

## Give an agent a job

Give Codex or Claude Code the saved HTML file. For a project with separate files and tests, [download the source ZIP](https://github.com/briedle-labs/puff-patrol/archive/refs/heads/main.zip), extract it and open the folder instead. In the project, edit [rules.js](rules.js) and double-click [index.html](index.html) to play.

Pick one prompt, then refresh your local game to see what changed.

> Give the Cannon a bigger blast radius at level 3. Show the new radius when I select the tower. Keep levels 1 and 2 the same.

> On wave 5, send a carrier that releases three tiny alien scouts when destroyed. Space them out along the path. Show me how to change the squad size.

> Add a second map with a different route and new tower sites. Let me pick my map before wave 1. Keep both maps playable offline.

Ask the agent to show you the files it changed and how it checked its work. To keep edits online or propose a change here, [fork the project](https://github.com/briedle-labs/puff-patrol/fork) with a GitHub account.

## Controls

| Action | How |
| --- | --- |
| Build | Drag a tower onto a + to preview its range. Release to build or drop away from the sites to cancel. You can also tap a tower and a site in either order. |
| Upgrade or sell | Tap a tower on the map. |
| Start a wave | Press **Start wave** or Space. |
| Swarm | Choose **Swarm** or press S to send a tighter formation. |
| Pause or resume | Use the pause button or Space during play. |
| Orbital strike | After 12 tower kills, press Q or tap **Orbital strike** to hit the lead ship and its neighbors. The number beside the ready strike shows how many ships are in range. |
| Speed up | Tap **1×** to cycle through three speeds. |
| Restart | Pause and choose **Restart game**. |
| Keyboard | Press 1 through 4 to pick a tower. Press Escape to cancel. |

## Where things live

| File | What to change |
| --- | --- |
| [rules.js](rules.js) | Starting resources, prices, attacks, ships, waves, Swarm settings, and map coordinates |
| [game.js](game.js) | How ships move, towers aim, and waves end |
| [sprites.js](sprites.js) | Vector art for towers, ships, and icons |
| [landscape.js](landscape.js) | Terrain, route, reactor, and sky |
| [display.js](display.js) | Animations, effects, and range previews |
| [play.js](play.js) | Buttons, sound, and game clock |
| [download.js](download.js) | How the website packs the game into one HTML file |
| [index.html](index.html) and [style.css](style.css) | Page layout and colors |

The game runs entirely in the browser. Each refresh starts a new run. The game makes no requests to an AI service.

If you have Node.js 22 or newer, run `node --test game.test.cjs` in this folder. [The tests](game.test.cjs) play through a win and a loss without opening a browser. Playing the game requires only a browser.

Agents can use the [Xeno Watch verification skill](.agents/skills/verify-xeno-watch/SKILL.md) to play the game in an isolated browser, check the layout and test offline edits. The verification tools are optional for players.

The [Oxanium font](https://github.com/google/fonts/tree/main/ofl/oxanium) uses a default weight of 700 in this game and ships under the [SIL Open Font License](fonts/OFL.txt).
