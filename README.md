# Saucer Siege

[Play in your browser](https://briedle-labs.github.io/saucer-siege/) · [Play the missions](https://briedle-labs.github.io/saucer-siege/missions.html) · [Saucer Siege Lab](https://briedle-labs.github.io/saucer-siege/lab.html) · [Build together](https://briedle-labs.github.io/saucer-siege/build.html) · [Download source ZIP](https://github.com/briedle-labs/saucer-siege/archive/refs/heads/main.zip)

Build towers, train squads and lead one soldier from Private to four-star General. Hold three maps against thirty waves each. The link opens the map and difficulty you last played on that device, and new players start on Vega Rift. On a phone, add it to your Home Screen to play full screen. The Home Screen copy may start its own save.

**Making this with a friend?** Open [the Cannon lab](https://briedle-labs.github.io/saucer-siege/build.html). Try hitting 12 aliens in one shot. Open **More to play → Build together** in the menu to include the game first and the Cannon configuration page second. Pick your Cannon, comet trails or a new idea and copy one prompt for Claude Code or Codex. Play your change locally, refine it in the same chat and reply **publish** when you want it live. Invited teammates can [push straight to the game](CONTRIBUTING.md) with Claude Code or the GitHub editor.

## Play the campaign

Pick [Vega Rift](https://briedle-labs.github.io/saucer-siege/?campaign=standard&map=vega), [Spore Hollow](https://briedle-labs.github.io/saucer-siege/?campaign=standard&map=bloom) or [Ember Divide](https://briedle-labs.github.io/saucer-siege/?campaign=standard&map=ember), on Standard or Veteran. The map's name beside the wave counter opens the choice at any time. Each map and difficulty keeps its own game.

1. Tap a **+** and build a Pulse, Cannon, Cryo, Tesla or Infantry. Put it near a bend, where it can fire twice.
2. Tap the ground to walk your hero. Towers and squads inside the gold ring fire faster, faster still when it holds one of each, and their kills promote you. **Follow the fight.**
3. Press **Start wave**, or **Swarm** to send the ships packed together for a credit bonus. Before each wave the briefing names the threat that matters most against what you have built.
4. Tap a defender to improve it. Towers rise to level 3, evolve one of two ways and reach level 5. Infantry trains into five squads and ten advanced weapons, and two identical squads can **form a platoon**.
5. Kills charge two weapons. Drag from **Strike** to aim the orbital strike while time slows. The **barrage** falls around your hero.

Clearing waves 3, 6 and 9 brings a choice of technology. Later you win more by shooting down a research ship or clearing a **contract**. A contract adds ships to a wave for an upgrade, credits or lost shields. The briefing says how much tougher it makes the wave, so read it before you sign. From wave five Gunships pin your best defender until your hero stands beside it. On wave six ships start to arrive through a **rift** behind your front line. The Shield Captain guards wave 5, the Mothership 12, the Regent 20 and the Rift Titan 30. Waves 10, 15 and 25 bring mini-bosses, different on every map, that each break one rule. After 30 you can keep going.

If the base falls, you see what got through and one thing to try. **Retry with my plan** gives you the same setup to adjust. When shields run low, you can go back up to three waves instead. **How to play** in the menu lists the rest.

Tap a defender to set its target. **First** aims closest to the exit. **Last** aims farthest from it. **Weakest** picks the lowest remaining health.

## Try a mission

Both [Lab missions](https://briedle-labs.github.io/saucer-siege/missions.html) use Vega Rift and leave your campaign save alone.

- In [Bonus mothership](https://briedle-labs.github.io/saucer-siege/mothership.html), let the ship fly past for free or divert fire to bring it down and earn alien tech. Keep an eye on the lane while your towers are busy.
- In [Field command](https://briedle-labs.github.io/saucer-siege/command.html), tap to move your Private. Choose how to support the defense as you earn promotions. Can you reach General with all 20 shields?

## Experiment with the game

Open [the Lab](https://briedle-labs.github.io/saucer-siege/lab.html) and tap **Compare → Compare my wave**. Every affordable tower and squad takes a turn defending one site. The table includes all earlier upgrade costs. Try another site, edit the fleet or change the budget. This isolates the weapon, so there’s no hero, technology or campaign unlock requirement.

**Can a single Cannon hold wave eight?** Open [Target practice](https://briedle-labs.github.io/saucer-siege/lab.html#aim=8). Switch between **First** (closest to the exit), **Last** (farthest from it) and **Weakest** (least health left). Watch the shield count change, then replay the wave to see where each shell lands. Try the same idea on [wave six](https://briedle-labs.github.io/saucer-siege/lab.html#aim=6) and [wave nine](https://briedle-labs.github.io/saucer-siege/lab.html#aim=9).

Use **Towers** and tap any tower on the Lab map to pick its target. Press **T** to cycle choices. Share and Pin keep the setting. Find defense keeps the chosen priority on each pad while it tries different towers.

**Can you save two shields without spending a credit?** Open [Saucer Siege Lab](https://briedle-labs.github.io/saucer-siege/lab.html) and run wave five with the soldier standing still. A Blink slips past the Tesla. Try again and move the soldier so the gold ring covers both the Tesla and the bend. Watch what happens to that same Blink.

Change a group of ships, set a budget and try a different defense. Compare results, let the Lab look for another solution or rewind and change a decision. Share the link with a friend and see if they can hold all 20 shields for less. Each experiment starts on Vega Rift and leaves your campaign save alone.

Our [development philosophy](AGENTS.md) is to **move fast and break things**. We want people to try the whole idea early and tell us what to change.

Can you hit all 12 ships with one shot? Open the [Cannon Lab](https://briedle-labs.github.io/saucer-siege/build.html#splash=237) and press **Fire Cannon**. Change the blast radius by one pixel and fire again. Choose **Copy a link to my Cannon** to share your setup.

Build new mechanics straight into the game, where they can interact. Use the Lab to isolate a decision and compare outcomes without changing campaign saves. See the [Lab roadmap](https://github.com/briedle-labs/saucer-siege/issues/18) and [gameplay ideas](https://github.com/briedle-labs/saucer-siege/issues/25).

## Ask a strategy question

With the source open in your coding assistant, ask “Can I keep all 20 shields for ten waves using just one Tesla?” The [Lab skill](.agents/skills/saucer-siege-lab/SKILL.md) walks through the experiment. To run it yourself, use Node 22 or newer in the project folder.

| Command | Experiment |
| --- | --- |
| `node lab/cli.cjs tesla` | Compare all ten sites from wave one with normal funds and upgrades. |
| `node lab/cli.cjs run` | Play the wave five experiment instantly. Append a quoted Lab link to try a friend's setup. |
| `node lab/cli.cjs find 250` | Simulate up to 250 defenses and give the best one a replay link. |
| `node lab/cli.cjs strikes` | Try 100 strike timings during the wave 12 boss fight. Check each against a full replay. |
| `node lab/balance.cjs` | Replay reference challenges. Add `--base` and the path to another game checkout to compare outcomes. |

CLI pads start at 0. The editor labels the first pad P1. The Lab uses a single wave, towers at levels 1–3 and a budget you set. Turn the soldier off to test towers alone. Even standing still, he can shoot passing ships. Search tries affordable one- and two-tower layouts and single changes to your defense. A stopped search reports the best result so far.

The balance check compares gameplay changes against the pull request base. If you meant to change the results, explain why on a line beginning with `Balance:` in the pull request description. Broken replays still fail.

## Scout the fleet

Open the briefing to see what's coming, how to fight each ship and which bosses lie ahead. A mini-boss arrives on waves 5, 10, 15 and 25, and each one asks for something different. Every time a boss raises a barrier, time slows and your strikes charge. One of them breaks it.

- **Wave 12 · Mothership.** Earn 240 bonus credits. Spend them to evolve a level 3 tower. Your base strike damage jumps from 48 to 120.
- **Wave 20 · Regent.** Watch for Blinks jumping past your defenses. Win to unlock level 5 and raise base strike damage to 288.
- **Wave 30 · Rift Titan.** Break two barriers and intercept the Reavers it launches. Win the sector, then try another map or choose **Continue in endless mode**. You keep your defense. The last four waves repeat, adding 30% of each fleet's original health per extra wave.

Between bosses, aim at the green cross to stop a Mender repairing nearby ships. Bulwarks block seven damage per hit. Use a heavy Cannon or pierce their armor. Reavers speed up at half health, so keep a Cryo near the exit.

## A one-minute challenge

[Can you beat 5,910 points?](https://briedle-labs.github.io/saucer-siege/#blitz=120000.5910) Choose a kit, build your towers and tap **Start Blitz**. Spend credits as the fleet approaches. You can change kits before launch.

- **Glacier** gives Cannon and Cryo a way to chill groups, then boosts damage to chilled ships.
- **Voltage** extends range, adds targets to Pulse and Tesla, and increases damage to heavy ships.
- **Meteor** charges bigger strikes faster. Every strike speeds up your towers.

Each kill earns 10 points. Keep the gap between kills under 1.5 seconds to build a multiplier up to 5×. A leak breaks your chain. Each extra ship you destroy with one strike earns 20 bonus points. Survive to earn 25 points per remaining shield.

Press **Blitz** or **B** for today's fleet. It changes at midnight UTC. **Shuffle fleet** gives you another. After a win, **Challenge a friend** creates a link with the same course and your score to beat. You can each pick any kit. High scores live in your browser. Links work on the honor system.

Reloading restarts a Blitz. Pause and choose **Back to campaign** to restore your regular defense.

## Pick up where you left off

A shared run plays from memory and leaves your own campaign alone. Reload to start it over from the link.

Your browser remembers your plan at launch. Reload to try that plan again. Retry returns you to the last cleared wave, before the latest purchases. You can undo planning orders even after reopening the game. Consecutive moves count as one walk.

Progress stays in this browser. If saving is blocked, you can still play, undo and retry in the open tab. Switching maps in the middle of a wave takes you back to the start of that wave when you return. **Restart** clears only the current map and difficulty and keeps your medals.

A tower game saved before the hero arrived opens at the same map and wave, with the same towers.

## Choose your map

A victory earns one star, an intact defense earns another and a special mission earns the third. The briefing shows your progress.

| Map | Tactic | Third star |
| --- | --- | --- |
| Vega Rift | Let a Cannon cover both sides of the first bend. | Earn 3 Swarm bonuses. |
| Spore Hollow | Carriers release 3 fast drones. Put Tesla near a switchback to catch them. | Destroy 8 ships in one shot. |
| Ember Divide | Fleets alternate between two portals. Place Pulse towers between the lanes to cover both. | Land 6 orbital strikes. |

## Build a loadout

After waves 3, 6 and 9 you can choose one of three free alien technologies. **Decide later** leaves the choice below the map between waves. Pause to see your current upgrades.

- **Frost shells + Shatter** turns Cannon blasts into a setup for extra damage from every tower.
- **Power cells + Supernova + Overdrive** rewards an active player with frequent, larger strikes that speed up every tower.
- **Forked lightning + Repair bots + Long sight** gives Pulse and Tesla extra targets, restores shields and extends tower range.

After the first boss, tap a level 3 tower and choose **Evolve**. Each tower can take its own path. Try a mix. Use **Undo** before launching to try another choice. After the second boss, either path can reach level 5 for 420 credits.

| Tower | Against crowds | Against tougher ships |
| --- | --- | --- |
| Pulse | Volley hits several targets at a time. | Railgun trades firing speed for range and armor piercing. |
| Cannon | Quake lands a wide blast. | Siege punches through armor in a smaller area. |
| Cryo | Glacier slows groups by 60%. | Prism makes chilled targets take 30% more damage. |
| Tesla | Arc storm jumps between eight targets. | Surge fires faster, hitting three targets harder. |

## A one-tower challenge

Can you get **five ships in one shot** and finish the first wave with **all 20 shields**? Place a single Cannon and choose **Swarm**. Try a different bend if you get four.

Swarm sends the same ships closer together. A perfect wave with a five-ship shot earns 20 extra credits. The challenge is optional on each wave. **Start wave** keeps the usual spacing.

## A soldier for wave 5

Open the [Hero drill](https://briedle-labs.github.io/saucer-siege/hero.html) from the Cannon Lab. A level 2 Tesla holds wave 5 of Vega Rift on its own until one extra Blink warps past it. Tap the map to move your Private. The soldier shoots ships inside the gold ring. Keep the Tesla in the ring and it fires 50% faster. After eight kills, your Private becomes a Sergeant. The ring widens, shots hit harder and the Tesla fires 70% faster inside the ring.

Try to save all 20 shields against one, two or three extra Blinks. Choose **Tesla only** to compare. Press **1×** to play at double speed. Choose **Retry** to change the setup during a wave. Copy a link to give a friend the same challenge. The drill leaves your campaign save alone.

## Make a game for a friend

Open **More to play → Make it yours** in the menu. The small map follows your sector choice. Try a preset or move any slider.

- **Loaded** gives you 500 credits. Try all four towers at once.
- **One hit** gives you one shield. Can you keep every ship out?
- **Mayhem** gives you an orbital strike every three tower kills. Pick Power cells to bring that down to two.
- **Big bang** changes the Cannon’s blast radius. Try Swarm at the bottom bend on Vega Rift.

**Play remix** starts a separate run. Pause and choose **Back to campaign** to return to your regular defense. The browser remembers the last remix you played separately from the main campaign.

**Share link** creates a link with the chosen map, starting credits, shields, kills per strike and optional Cannon blast radius. It opens the published game with those settings. [Try a five-shield Spore Hollow defense](https://briedle-labs.github.io/saucer-siege/#remix=bloom.500.5.4). You can copy the link and send it yourself. The game has no server for player data.

**Save remix** puts your settings in the HTML file. This also works from a downloaded copy. Use this file if you changed any code or artwork.

## Play offline

Open the menu in the [game](https://briedle-labs.github.io/saucer-siege/) and choose **More to play → Download**. Double-click **Saucer Siege.html** to play in your browser. The download contains the starting rules and an empty board. The file includes the code, artwork, sounds, and font. You can play and edit it offline without a GitHub account.

## Try your first change

1. Open the saved HTML file in a text editor.
2. Search for `const RULES`. Change the first `gold` value to `500` and save.
3. Refresh your local game. You now have 500 credits. Build one of each tower before the first wave.

Want to experiment with Swarm? Find `swarm` in the rules and change `gapScale` from `0.5` to `0.8`. That gives your tower more time between ships, but makes it harder to catch five in one blast.

For an earlier upgrade, change the first `wave: 3` in `drafts` to `wave: 1`. Swap a pair of technology IDs between rows to change which combinations you can collect.

Try another edit. In the first row of `waves`, change `'red'` to `'yellow'`. Refresh the game and watch how much faster the first wave moves.

## Give an agent a job

Give Codex or Claude Code the saved HTML file. For a project with separate files and tests, [download the source ZIP](https://github.com/briedle-labs/saucer-siege/archive/refs/heads/main.zip), extract it and open the folder instead. In the project, edit [rules.js](rules.js) and double-click [index.html](index.html) to play. To export your edits, [test a one-file download](CONTRIBUTING.md#test-a-one-file-download). If you plan to publish, [start with a Git clone](CONTRIBUTING.md#publish-with-git).

Pick one prompt, then refresh your local game to see what changed.

> Give the Cannon a bigger blast radius at level 3. Show the new radius when I select the tower. Keep levels 1 and 2 the same.

> When a carrier breaks apart, draw a puff of glowing spores around each new drone. Keep the route visible as they fly away.

> Make a fourth sector on an icy moon. Give it three entrances and one shared base. Check that every site reaches a lane and the download plays offline.

Ask the agent to show you the files it changed and how it checked its work. If you've accepted a Write invitation, follow [the shared project guide](CONTRIBUTING.md) to publish the change. You can also [fork the project](https://github.com/briedle-labs/saucer-siege/fork) for your own version.

## Controls

| Action | How |
| --- | --- |
| Build | Tap a **+** and choose, or press 1 to 5. On a computer you can also drag a defender onto a site, or pick one and then a site. |
| Walk | Tap the ground, drag, or use the arrow keys. |
| Change map | Tap the map's name or press **O**. |
| Improve, evolve or sell | Tap a defender. The number keys pick a card. **A** changes its aim and **M** forms a platoon. |
| Start a wave | **Start wave** or Space. **Swarm** or **S** sends a tighter formation. |
| Pause or resume | The pause button or Space during a wave. You can give orders while paused. |
| Orbital strike | Drag from **Strike** to aim. A tap or **Q** hits the lead ship or a raised barrier. |
| Barrage | Tap it or press **B** with your hero near the ships. |
| Nuke | Tap it twice, or press **N** twice. |
| Speed up | **1×** cycles through three speeds. |
| Undo | **Undo** or **Z** between waves. |

## Where things live

| File | What to change |
| --- | --- |
| [rules.js](rules.js) | Starting resources, prices, attacks, ships, waves, tech, Swarm settings and map coordinates |
| [game.js](game.js) | How ships move, towers aim, and waves end |
| [sprites.js](sprites.js) and [armada.js](armada.js) | Vector art for towers, ships, bosses and icons |
| [forces.js](forces.js) and [siege.js](siege.js) | The campaign: squads, waves on each map, contracts, technology and the hero |
| [siege-ui.js](siege-ui.js), [siege-maps.js](siege-maps.js) and [siege-view.js](siege-view.js) | Its screen, the map choice and how the battlefield fits a phone |
| [siege-art.js](siege-art.js) | Squads, bosses, the hero and battle effects |
| [opening.js](opening.js) | Which game a link opens |
| [campaign.js](campaign.js) | Fleet tips, milestones and evolution choices |
| [presets.js](presets.js) | The starter setups under Make it yours, including Big bang |
| [build.html](build.html) and [build.js](build.js) | The first Cannon experiment and teammate prompts |
| [lab.html](lab.html) and [lab/ui.js](lab/ui.js) | Edit waves, place towers, compare runs and share replays |
| [lab/runner.js](lab/runner.js) and [lab/search.js](lab/search.js) | Simulate a challenge, replay orders and look for a defense |
| [hero.js](hero.js), [hero-ui.js](hero-ui.js) and [hero.html](hero.html) | The soldier, its ring and promotion, and the wave 5 Blink drill |
| [hero-art.js](hero-art.js) | How the soldier looks and shoots in the drill, Field command and the Lab |
| [invite.js](invite.js) | Share links, invitations and email drafts |
| [remix.js](remix.js) and [workshop.js](workshop.js) | Which rules change with the sliders and how the share link works |
| [blitz.js](blitz.js) and [blitz-ui.js](blitz-ui.js) | Challenge fleets, kits, points and score links |
| [progress.js](progress.js) | Saving defenses, retrying waves and keeping records in your browser |
| [guide.js](guide.js) | Map previews, first moves and the illustrated help panel |
| [sectors.js](sectors.js) | Map selection for remixes and Blitz |
| [landscape.js](landscape.js) | Vega Rift, routes, reactors and sky |
| [spore.js](spore.js) and [ember.js](ember.js) | Mushrooms, glowing pools, lava and furnaces |
| [display.js](display.js) | Animations, effects, and range previews |
| [controls.js](controls.js) | Dragging a tower or aiming a strike |
| [tech.js](tech.js) | Tech cards, badges and explanations |
| [voice-note.js](voice-note.js) | Speaking a note to the makers |
| [play.js](play.js) | Buttons, sound, and game clock |
| [download.js](download.js) | How the website packs the game into one HTML file |
| [index.html](index.html) and [style.css](style.css) | Page layout and colors |

The game runs entirely in your browser. It makes no requests to an AI service. If you tap the microphone in **Tell the makers**, your browser turns your speech into text and may send the sound to its maker, such as Apple or Google. The game never records or stores it.

If you have Node.js 22 or newer, run `node --test` in this folder. The [game tests](game.test.cjs), [campaign tests](campaign.test.cjs), [sector tests](sectors.test.cjs), [save tests](progress.test.cjs), [remix tests](remix.test.cjs) and [hero drill tests](hero.test.cjs) check combat, campaign outcomes, recovery and sharing without opening a browser. Playing the game requires only a browser.

Agents can use the [game verification skill](.agents/skills/verify-saucer-siege/SKILL.md) to play in an isolated browser, check the layout and test offline edits. The [Lab verification skill](.agents/skills/verify-saucer-siege-lab/SKILL.md) checks tower sweeps, strike timings, pins, replays, shared links and search against the simulation. Both tools are optional for players.

The [Oxanium font](https://github.com/google/fonts/tree/main/ofl/oxanium) uses a default weight of 700 in this game and ships under the [SIL Open Font License](fonts/OFL.txt).
