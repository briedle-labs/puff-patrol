# Saucer Siege Lab verification map

Each drive starts from an unmodified checkout and a clean browser context. Run commands from the checkout root. Read a feature's file before you change its journey.

| Player journey | Drives |
| --- | --- |
| [Order the soldier to hold the wave 5 bend](takeover.md) | `hero` |
| [Pin the same defense twice and compare one move](compare.md) | `compare` |
| [Compare Classic and Experimental defenders on one site](compare.md#compare-defenders) | `arsenal` |
| [Choose a mission or change a tower's target](missions.md) | `missions`, `aim` |
| [Send the challenge to a friend, who retakes it by touch and watches the replay](share.md) | `share` |
| [Find the best defense, adopt it and watch it](search.md) | `search` |
| [Compare a lone Tesla on each of the 10 Vega pads](tesla.md) | `tesla` |
| [Branch 100 boss-barrier strikes from one snapshot](strikes.md) | `strikes` |

The drives leave some controls to manual checks. These include the Wave tab editor, building and upgrading towers, Watch and Delete on individual pins, Orbital strike takeover, the scrubber and its ±1 s steps, Jump to leak, Trim to fit and the damaged link banner. Report any affected control that you could not reach.

If a price, wave or rule changes on purpose, take the new expected numbers from `node lab/cli.cjs`, not from memory. Every browser drive already cross-checks its verdict against the CLI.
