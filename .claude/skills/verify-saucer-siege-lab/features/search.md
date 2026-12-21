# Find defense

## Sub-features

Find defense from the verdict bar, the Search tab's progress, the coverage badge, the winner card (summary and tower chips), and Adopt & watch.

## How to get to it (user POV)

On the leaking drill, press **Find defense**. The Search tab opens and tests plans. When it finishes, the badge reads `All 3901 plans covered · 1143 simulated` and the winner reads `Perfect! 20/20 shields · No leaks · 210/350 cr`, with chips `Pad 4 · Cannon Lv1` and `Pad 9 · Pulse Lv2`. **Adopt & watch** loads the winner and starts playing it.

## Driving it with control.py

Preconditions: a fresh preset page. The CLI search on the page's link must be exhaustive and have simulated at least one plan.

- **Ask the CLI first.** `uv run --script .agents/skills/verify-saucer-siege-lab/control.py drive search` runs `node lab/cli.cjs find <link> 1000000` (`find-page.json`). It fails if `tested` or `total` is 0, or if the search is not exhaustive.
- **Search in the page.** The drive clicks `#quickSearchBtn` and expects `#tabSearch` to have `aria-selected="true"` (`search-running.png`). `#searchCoverageBadge` must read `All <total> plans covered · <tested> simulated`, using the CLI's numbers. `.winnerTowerChip` must list the CLI's winner, and `#searchWinnerSummary` must show its shields (`search-done.png`).
- **Adopt and watch.** The drive clicks `#adoptWatchBtn` and expects `#playLabel` `Pause`. The decoded link's towers must equal the CLI's winner, and the verdict chips must equal `node lab/cli.cjs run <link>` (`search-adopted.png`).

## Gotchas

Chips number pads from 1, while the runner and CLI number them from 0. The drive converts. The page search has no run limit, so compare it with a CLI limit high enough to finish. The badge copy changed in a3da2af from `Exhaustive · …` to `All … plans covered`. Update the expectation when that copy changes on purpose.
