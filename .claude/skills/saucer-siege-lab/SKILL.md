---
name: saucer-siege-lab
description: Use to answer Saucer Siege strategy questions, design a challenge, test a balance idea, or find a cheaper defense in the Lab.
---

# Saucer Siege Lab

Turn the player's question into a starting position, one change and a measure of success. State assumptions that matter. For “beat it”, try to keep all 20 shields and then spend less. Ask only if a missing decision changes the experiment. Protect campaign saves during playtests. When implementing gameplay, follow the [campaign guidance](../../../AGENTS.md).

## Play one example

Run from the project root with Node 22 or newer.

```sh
node lab/cli.cjs tesla
```

“Can one Tesla clear ten waves?” means start a normal Vega Rift game at each site with 150 credits, upgrade that tower as soon as funds allow between waves, skip technology and strikes, and stop at ten waves or defeat. Check that all ten sites were tried. For consecutive perfect waves, count up to the first breach. The total `perfectWaves` also counts later waves. Name the best site by its location, what got through first and how many shields remained. Translate ship IDs with [campaign.js](../../../campaign.js). CLI pad 0 is site 1 in the editor.

For a single-wave sandbox, open [Saucer Siege Lab](https://briedle-labs.github.io/saucer-siege/lab.html). Try the extra Blink with the soldier idle, then move to the bend beside the Tesla. The starting credits and installed towers belong to that setup. A win there says nothing about affording those towers in earlier waves.

## Test a tower's aim

Start with [one Cannon on wave 8](https://briedle-labs.github.io/saucer-siege/lab.html#aim=8) or run `node lab/cli.cjs run "#aim=8"`. Tap a placed tower in **Towers** mode. Compare First (nearest the exit), Last (farthest from the exit) and Weakest (lowest remaining health, with First breaking ties). Each choice only considers ships in range. The corresponding tower field is `target` with values `first` (omitted by default), `last` or `weakest`.

Hold the wave, defense and timed orders fixed while changing aim. Use `find` to change the towers instead. It holds aim fixed per pad and gives new pads First. Try `#aim=6` and `#aim=9` before calling a priority best across waves.

## Compare Classic and Experimental

In **Compare**, choose a site and **Compare my wave**. The Lab spends up to your credit cap for each defender, one at a time. It includes the full cost of earlier upgrades. Compare actual spend as well as shields and first leak. Everyone aims at First with no hero, tech or timed orders. This tests weapons against the Lab fleet. It skips campaign unlocks and changes in enemy strength.

## Compare mission tactics

Open [Missions](https://briedle-labs.github.io/saucer-siege/missions.html) to play or watch examples. Run `node lab/cli.cjs missions` to compare the recorded tactics. For a player's own mission replay, pass their complete quoted link to `node lab/cli.cjs run`. Compare choices on the same mission.

- For the bonus mothership, report both the shields left and whether the player salvaged alien tech. A safe pass and a successful intercept answer different questions.
- For Field command, report the rank reached and the effect of the chosen abilities. Keep movement and ability timing fixed when isolating a single choice.

## Compare and share a custom wave

Start with one run. Use a quoted link fragment to reproduce a player's setup. Check the rules revision before comparing. If an old link is incompatible, keep it intact and describe the nearest experiment the current game can run.

```sh
node lab/cli.cjs run
node lab/cli.cjs find
node lab/cli.cjs strikes
```

Use `node lab/cli.cjs find 250` to try up to 250 defenses. To investigate a friend's setup, put their quoted link after `find` and before the limit. Pass the saved JSON output to `node lab/cli.cjs run` to replay the best result. The search considers up to two towers and single edits to the starting defense. A stationary soldier still fires, so turn the soldier off for a towers-only comparison. Use `strikes` for the wave 12 timing experiment. Report how many candidates were tried, which choices were fixed and what was outside the search. An unfinished search can only name the best result seen so far.

For unattended work, set a trial limit before starting. Save the inputs, revision, timed decisions and output outside the repository along with the strongest counterexample. Stop at the limit or when the question is settled. If a mechanic is missing, run the closest supported comparison, explain the difference and give a reproducible next experiment.

Tell the player what changed at the first breach. Give them a link they can play or an exact command, plus one thing to change themselves. Let them judge the fun. Apply [Skill improvement](../../../CONTRIBUTING.md#skill-improvement) after each use, including unattended runs.
