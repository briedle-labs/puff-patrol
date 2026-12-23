---
name: saucer-siege-lab
description: Use to answer Saucer Siege strategy questions, design a challenge, test a balance idea, or find a cheaper defense in the Lab.
---

# Saucer Siege Lab

Test one change at a time and state assumptions that matter. “Beat it” means keep all 20 shields, then spend less. Ask only if a missing decision changes the experiment. Protect campaign saves during playtests. For gameplay changes, follow the [campaign guidance](../../../AGENTS.md).

Run from the project root with Node 22 or newer. Quote links.

- `node lab/cli.cjs tesla` plays a normal Vega Rift game at each of the ten sites with one Tesla and 150 credits. It upgrades when affordable between waves, uses no technology or strikes, and stops at ten waves or defeat. Check that all ten sites were tried. `perfectWaves` also counts waves after a breach, so for consecutive perfect waves count up to the first breach. Name the best site by location, what got through first and the shields left. Translate ship IDs with [campaign.js](../../../campaign.js). CLI pad 0 is site 1 in the editor.
- `node lab/cli.cjs run "<link>"` replays a Lab or complete mission link, or saved JSON output. With no argument it runs the default wave.
- `node lab/cli.cjs find "<link>" 250` tries up to 250 defenses: up to two towers, plus single edits to the starting one. The link is optional. Aim stays fixed per pad and new pads get First. Report the candidates tried, fixed choices and what was outside the search. An unfinished search only names the best seen so far.
- `node lab/cli.cjs strikes` tests wave 12 strike timing.
- `node lab/cli.cjs missions` compares the recorded mission tactics.

The [Lab page](https://briedle-labs.github.io/saucer-siege/lab.html) is a single-wave sandbox. A win there says nothing about affording those towers in earlier waves. Play or watch missions [here](https://briedle-labs.github.io/saucer-siege/missions.html).

- **Soldier.** A stationary soldier still fires. Turn it off for a towers-only comparison.
- **Aim.** Tap a placed tower in **Towers** mode, or set its `target` to `first` (nearest the exit, omitted by default), `last` or `weakest` (lowest remaining health, ties to First). Only ships in range count. Hold the wave, defense and timed orders fixed. Start with [`#aim=8`](https://briedle-labs.github.io/saucer-siege/lab.html#aim=8), one Cannon on wave 8. Also try `#aim=6` and `#aim=9` before calling a priority best across waves.
- **Classic and Experimental.** **Compare** > **Compare my wave** spends up to the credit cap on one defender at a time, earlier upgrades included. Compare actual spend, shields and first leak. Everyone aims at First with no hero, tech or timed orders. Campaign unlocks and enemy strength changes are skipped.
- **Missions.** Compare choices on the same mission. For the bonus mothership, report shields left and whether alien tech was salvaged. For Field command, report the rank and the effect of the abilities. Fix movement and ability timing when isolating one choice.
- **Old links.** Check the rules revision before comparing. Keep an incompatible link intact and describe the nearest experiment the current game can run.

For unattended work, set a trial limit first and stop there or when the question is settled. Save the inputs, revision, timed decisions, output and strongest counterexample outside the repository. If a mechanic is missing, run the closest supported comparison, explain the difference and give a reproducible next experiment.

Tell the player what changed at the first breach, with a playable link or exact command and one thing to change themselves. Let them judge the fun. Apply [Skill improvement](../../../CONTRIBUTING.md#skill-improvement) after each use, including unattended runs.
