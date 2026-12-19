# Puff Patrol

[Play in your browser](https://briedle-labs.github.io/puff-patrol/) · [Download source ZIP](https://github.com/briedle-labs/puff-patrol/archive/refs/heads/main.zip)

Protect the castle at Willow Bend through 12 waves of balloons. Start with a Dart tower near the first bend. Spend the gold you earn on upgrades, or save for a Storm tower to catch groups. Keep an eye out for the purple boss.

## Play offline

Choose **Download game** under the [map](https://briedle-labs.github.io/puff-patrol/). Double-click **Puff Patrol.html** to start a fresh game in your browser. The file includes the code, artwork, sounds, and font. You can play and edit it offline without a GitHub account.

## Try your first change

1. Open the saved HTML file in a text editor.
2. Search for `const RULES`. Change the first `gold` value to `500` and save.
3. Refresh your local game. You now have 500 gold. Build one of each tower before the first wave.

Try another edit. In the first row of `waves`, change `'red'` to `'yellow'`. Refresh the game and watch how much faster the first wave moves.

## Give an agent a job

Give Codex or Claude Code the saved HTML file. For a project with separate files and tests, [download the source ZIP](https://github.com/briedle-labs/puff-patrol/archive/refs/heads/main.zip), extract it and open the folder instead. In the project, edit [rules.js](rules.js) and double-click [index.html](index.html) to play.

Pick one prompt, then refresh your local game to see what changed.

> Give the Cannon a bigger blast radius at level 3. Show the new radius when I select the tower. Keep levels 1 and 2 the same.

> Add a rainbow balloon on wave 5. When it pops, spawn three red balloons a short distance apart at the same spot on the path. Show me how to change the number of balloons it releases.

> Add a second map with a different route and new tower sites. Let me pick my map before wave 1. Keep both maps playable offline.

Ask the agent to show you the files it changed and how it checked its work. To keep edits online or propose a change here, [fork the project](https://github.com/briedle-labs/puff-patrol/fork) with a GitHub account.

## Controls

| Action | How |
| --- | --- |
| Build | Pick a tower and tap a +, or pick the site first. |
| Upgrade or sell | Tap a tower on the map. |
| Start a wave | Press **Start wave** or Space. |
| Pause or resume | Use the pause button or Space during play. |
| Speed up | Tap **1×** to cycle through three speeds. |
| Restart | Pause and choose **Restart game**. |
| Keyboard | Press 1 through 4 to pick a tower. Press Escape to cancel. |

## Where things live

| File | What to change |
| --- | --- |
| [rules.js](rules.js) | Starting resources, prices, attacks, balloons, waves, and map coordinates |
| [game.js](game.js) | How balloons move, towers aim, and waves end |
| [sprites.js](sprites.js) | Pixel art for towers, balloons, and icons |
| [landscape.js](landscape.js) | Terrain, bridge, castle, and sky |
| [display.js](display.js) | Animations, effects, and range previews |
| [play.js](play.js) | Buttons, sound, and game clock |
| [download.js](download.js) | How the website packs the game into one HTML file |
| [index.html](index.html) and [style.css](style.css) | Page layout and colors |

The game runs entirely in the browser. Each refresh starts a new run. The game makes no requests to an AI service.

If you have Node.js 22 or newer, run `node --test game.test.cjs` in this folder. [The tests](game.test.cjs) play through a win and a loss without opening a browser. Playing the game requires only a browser.

The [Jersey 10 font](https://github.com/google/fonts/tree/main/ofl/jersey10) ships under the [SIL Open Font License](fonts/OFL.txt).
