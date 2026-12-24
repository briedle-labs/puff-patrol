# Give the campaign its own rules and saves in the shared combat engine

The tower game behind Blitz, remixes, missions and the Lab compares its entire rules table with each save, and Lab links include its revision. The campaign builds on that table without changing it, so both run the same combat code and every existing link and challenge still plays.

The campaign takes its fleets, towers and maps from the tower game and lays the hero, squads, rift and contracts over them. A tower game saved before the hero existed opens in the campaign at the same map and wave. It gets a slot of its own beside the campaign's, and the original value is never written, so neither game replaces the other and nothing is lost if the import turns out wrong.

Each map and difficulty has its own checkpoint and a list of planning orders. Reloading replays those orders. A retry drops them unless the player keeps the plan. If prices change, orders the player can no longer afford are skipped while the cleared waves and earned upgrades survive.

The save also keeps the starts and plans of the three waves before the current one, because shields carry over and one costly wave can leave the next ones unwinnable. Going back drops the later starts and counts as one retry. Run links leave these starts out.

A seed picks each campaign's contracts and upgrades, so a reload or retry offers the same ones and nothing can be rerolled. Saves from before seeds share one fixed seed whose first offer is the three upgrades they already had. Best shields and medals sit in their own slot because a restart clears the checkpoint.

The Lab's squad comparison reads the campaign's own squads, so tuning a squad changes that table. The Lab's towers and challenges never change with it.
