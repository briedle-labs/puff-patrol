# Saucer Siege Lab verification map

Run a drive from the checkout root with `uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive <name>`. Read a feature's file before you change its journey.

| Player journey | Drives |
| --- | --- |
| [Order the soldier to hold the wave 5 bend](takeover.md) | `hero` |
| [Pin the same defense twice and compare one move](compare.md) | `compare` |
| [Compare Classic and Experimental defenders on one site](compare.md#compare-defenders) | `arsenal` |
| [Choose a mission or change a tower's target](missions.md) | `missions`, `aim` |
| [Share the challenge, retake it by touch and watch the replay](share.md) | `share` |
| [Find the best defense, adopt it and watch it](search.md) | `search` |
| [Compare a lone Tesla on each of the 10 Vega pads](tesla.md) | `tesla` |
| [Branch 100 boss-barrier strikes from one snapshot](strikes.md) | `strikes` |

No drive covers the Wave tab editor, building and upgrading towers, Watch and Delete on individual pins, Orbital strike takeover, the scrubber and its ±1 s steps, Jump to leak, Trim to fit or the damaged link banner. Check affected ones by hand and report any you could not reach.

If a price, wave or rule changes on purpose, take the new expected numbers from `node lab/cli.cjs`, not from memory.
