# Puff Patrol

[Play in your browser](https://briedle-labs.github.io/puff-patrol/) · [Download the game and source](https://github.com/briedle-labs/puff-patrol/archive/refs/heads/main.zip)

Protect the castle at Willow Bend through 12 waves of balloons. Start with a Dart tower near the first bend. Spend the gold you earn on upgrades, or save for a Storm tower to catch groups. Keep an eye out for the purple boss.

## Try your first change

You can play and edit a copy without a GitHub account.

1. [Download the ZIP](https://github.com/briedle-labs/puff-patrol/archive/refs/heads/main.zip) and extract it.
2. Double-click [index.html](index.html) in the extracted folder. Look at the gold count.
3. Open [rules.js](rules.js) in a text editor. Change the first `gold` value to `500` and save.
4. Refresh the game. You now have 500 gold. Build one of each tower before the first wave.

Try another edit. In the first row of `waves`, change `'red'` to `'yellow'`. Refresh the game and watch how much faster the first wave moves.

## Give an agent a job

Open the extracted folder in Codex or Claude Code. Pick one prompt, then refresh the game to see what changed.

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
| [index.html](index.html) and [style.css](style.css) | Page layout and colors |

The game runs entirely in the browser. Each refresh starts a new run. The game makes no requests to an AI service.

If you have Node.js 22 or newer, run `node --test game.test.cjs` in this folder. [The tests](game.test.cjs) play through a win and a loss without opening a browser. Playing the game requires only a browser.

The [Jersey 10 font](https://github.com/google/fonts/tree/main/ofl/jersey10) ships under the [SIL Open Font License](fonts/OFL.txt).
