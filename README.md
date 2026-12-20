# Xeno Watch

[Play in your browser](https://briedle-labs.github.io/puff-patrol/) · [Download source ZIP](https://github.com/briedle-labs/puff-patrol/archive/refs/heads/main.zip)

Defend three planets from 12 waves of alien ships each. Start at Vega Rift. Place a Pulse tower near the first bend and a Cannon around the next turn. Spend credits to upgrade your defenses before the Mothership arrives. If it reaches your base, it drains all 20 shields.

Charge **Orbital strike** with 12 tower kills. Drag from its button to slow time and aim at a crowd. Release when the count looks good. A miss keeps your charge. A quick tap hits the lead group.

The Mothership raises a barrier at half health. You get a free strike. Tap **Break barrier** to punch through, or let the towers wear it down. After wave 12, **Continue in endless mode** keeps your towers, tech and shields. Each new fleet gains another 30% of its base health.

## A one-minute challenge

[Can you beat 5,910 points?](https://briedle-labs.github.io/puff-patrol/#blitz=120000.5910) Choose a kit, build your towers and tap **Start Blitz**. Spend credits as the fleet approaches. You can change kits before launch.

- **Glacier** gives Cannon and Cryo a way to chill groups, then boosts damage to chilled ships.
- **Voltage** extends range, adds targets to Pulse and Tesla, and increases damage to heavy ships.
- **Meteor** charges bigger strikes faster. Every strike speeds up your towers.

Each kill earns 10 points. Keep the gap between kills under 1.5 seconds to build a multiplier up to 5×. A leak breaks your chain. Each extra ship you destroy with one strike earns 20 bonus points. Survive to earn 25 points per remaining shield.

Press **Blitz** or **B** for today's fleet. It changes at midnight UTC. **Shuffle fleet** gives you another. After a win, **Challenge a friend** creates a link with the same course and your score to beat. You can each pick any kit. High scores live in your browser. Links work on the honor system.

Reloading restarts a Blitz. Pause and choose **Back to campaign** to restore your regular defense.

## Pick up where you left off

Between waves, **Undo** or **Z** reverses your last build, upgrade or sale. Keep tapping to take back more changes. Starting a wave or reloading commits your purchases. If your base falls, **Retry wave** takes you back to the last wave you cleared, before you spent those credits or picked new tech.

Close the tab mid-wave and reopen the game in the same browser. Your defense returns to the start of that wave, ready to launch. The map menu shows your best stars and highest endless wave cleared in each sector.

Progress stays in this browser. If saving is blocked, you can still play, undo and retry in the open tab. Pause to check the save status. Restarting or changing sectors ends the current run and keeps your records. Editing the rules starts a fresh defense so you can try your changes.

## Choose your sector

Each sector is a different map. Try all three by tapping the map previews before you build. During a run, open **Maps** beside the wave counter or press **M**. Tap **?** for an illustrated guide. A victory earns one star, an intact defense earns another and a special mission earns the third. Pause to see the goals.

| Sector | Tactic | Third star |
| --- | --- | --- |
| Vega Rift | Let a Cannon cover both sides of the first bend. | Earn 3 Swarm bonuses. |
| Spore Hollow | Carriers release 3 fast drones. Put Tesla near a switchback to catch them. | Destroy 8 ships in one shot. |
| Ember Divide | Fleets alternate between two portals. Place Pulse towers between the lanes to cover both. | Land 6 orbital strikes. |

## Build a loadout

After waves 3, 6 and 9 you can choose one of three free alien technologies. **Decide later** leaves the choice below the map between waves. Pause to see your current upgrades.

- **Frost shells + Shatter** turns Cannon blasts into a setup for extra damage from every tower.
- **Power cells + Supernova + Overdrive** rewards an active player with frequent, larger strikes that speed up every tower.
- **Forked lightning + Repair bots + Long sight** gives Pulse and Tesla extra targets, restores shields and extends tower range.

## A one-tower challenge

Can you get **five ships in one shot** and finish the first wave with **all 20 shields**? Place a single Cannon and choose **Swarm**. Try a different bend if you get four.

Swarm sends the same ships closer together. A perfect wave with a five-ship shot earns 20 extra credits. The challenge is optional on each wave. **Start wave** keeps the usual spacing.

## Make a game for a friend

Open **Make it yours** under the board. On a phone, look for **Remix**. The small map follows your sector choice. Try a preset or move any slider.

- **Loaded** gives you 500 credits. Try all four towers at once.
- **One hit** gives you one shield. Can you keep every ship out?
- **Mayhem** gives you an orbital strike every three tower kills. Pick Power cells to bring that down to two.

**Play remix** starts a separate run. Pause and choose **Back to campaign** to return to your regular defense. The browser remembers the last remix you played separately from the main campaign.

**Share link** creates a link with only the chosen map, starting credits, shields and kills per strike. It opens the published game with those settings. [Try a five-shield Spore Hollow defense](https://briedle-labs.github.io/puff-patrol/#remix=bloom.500.5.4). You can copy the link and send it yourself. The game has no server for player data.

**Save remix** puts your settings in the HTML file. This also works from a downloaded copy. Use this file if you changed any code or artwork.

## Play offline

Choose **Download game** under the [map](https://briedle-labs.github.io/puff-patrol/). Double-click **Xeno Watch.html** to play in your browser. The download contains the starting rules and an empty board. The file includes the code, artwork, sounds, and font. You can play and edit it offline without a GitHub account.

## Try your first change

1. Open the saved HTML file in a text editor.
2. Search for `const RULES`. Change the first `gold` value to `500` and save.
3. Refresh your local game. You now have 500 credits. Build one of each tower before the first wave.

Want to experiment with Swarm? Find `swarm` in the rules and change `gapScale` from `0.5` to `0.8`. That gives your tower more time between ships, but makes it harder to catch five in one blast.

For an earlier upgrade, change the first `wave: 3` in `drafts` to `wave: 1`. Swap a pair of technology IDs between rows to change which combinations you can collect.

Try another edit. In the first row of `waves`, change `'red'` to `'yellow'`. Refresh the game and watch how much faster the first wave moves.

## Give an agent a job

Give Codex or Claude Code the saved HTML file. For a project with separate files and tests, [download the source ZIP](https://github.com/briedle-labs/puff-patrol/archive/refs/heads/main.zip), extract it and open the folder instead. In the project, edit [rules.js](rules.js) and double-click [index.html](index.html) to play.

Pick one prompt, then refresh your local game to see what changed.

> Give the Cannon a bigger blast radius at level 3. Show the new radius when I select the tower. Keep levels 1 and 2 the same.

> When a carrier breaks apart, draw a puff of glowing spores around each new drone. Keep the route visible as they fly away.

> Make a fourth sector on an icy moon. Give it three entrances and one shared base. Check that every site reaches a lane and the download plays offline.

Ask the agent to show you the files it changed and how it checked its work. To keep edits online or propose a change here, [fork the project](https://github.com/briedle-labs/puff-patrol/fork) with a GitHub account.

## Controls

| Action | How |
| --- | --- |
| Build | Drag a tower onto a + to preview its range. Release to build or drop away from the sites to cancel. You can also tap a tower and a site in either order. |
| Change sector | Tap **Maps** or press **M**. Confirming a switch ends the current run. |
| Upgrade or sell | Tap a tower on the map. |
| Start a wave | Press **Start wave** or Space. |
| Swarm | Choose **Swarm** or press S to send a tighter formation. |
| Pause or resume | Use the pause button or Space during play. |
| Orbital strike | Drag from the button to aim. Q or a tap automatically targets the leader or the active Mothership barrier. |
| Alien tech | Select a card or press 1, 2 or 3 while choosing. |
| Speed up | Tap **1×** to cycle through three speeds. |
| Restart | Pause and choose **Restart game**. |
| Keyboard | Press 1 through 4 to pick a tower. Press Escape to cancel. |

## Where things live

| File | What to change |
| --- | --- |
| [rules.js](rules.js) | Starting resources, prices, attacks, ships, waves, tech, Swarm settings and map coordinates |
| [game.js](game.js) | How ships move, towers aim, and waves end |
| [sprites.js](sprites.js) | Vector art for towers, ships, and icons |
| [remix.js](remix.js) and [workshop.js](workshop.js) | Which rules change with the sliders and how the share link works |
| [blitz.js](blitz.js) and [blitz-ui.js](blitz-ui.js) | Challenge fleets, kits, points and score links |
| [progress.js](progress.js) | Saving defenses, retrying waves and keeping records in your browser |
| [guide.js](guide.js) | Map previews, first moves and the illustrated help panel |
| [sectors.js](sectors.js) | Map selection, mission goals and stars |
| [landscape.js](landscape.js) | Vega Rift, routes, reactors and sky |
| [spore.js](spore.js) and [ember.js](ember.js) | Mushrooms, glowing pools, lava and furnaces |
| [display.js](display.js) | Animations, effects, and range previews |
| [controls.js](controls.js) | Dragging a tower or aiming a strike |
| [tech.js](tech.js) | Tech cards, badges and explanations |
| [play.js](play.js) | Buttons, sound, and game clock |
| [download.js](download.js) | How the website packs the game into one HTML file |
| [index.html](index.html) and [style.css](style.css) | Page layout and colors |

The game runs entirely in your browser. It makes no requests to an AI service.

If you have Node.js 22 or newer, run `node --test` in this folder. The [game tests](game.test.cjs), [sector tests](sectors.test.cjs), [save tests](progress.test.cjs) and [remix tests](remix.test.cjs) check combat, campaign outcomes, recovery and sharing without opening a browser. Playing the game requires only a browser.

Agents can use the [Xeno Watch verification skill](.agents/skills/verify-xeno-watch/SKILL.md) to play the game in an isolated browser, check the layout and test offline edits. The verification tools are optional for players.

The [Oxanium font](https://github.com/google/fonts/tree/main/ofl/oxanium) uses a default weight of 700 in this game and ships under the [SIL Open Font License](fonts/OFL.txt).
