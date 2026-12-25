# Find defense

`drive search` compares **Find defense** on the preset with `node lab/cli.cjs find <link> 1000000`. It fails if the CLI search is empty or not exhaustive.

- The drive captures `search-running.png` mid-search, then checks that the finished coverage badge, winner chips and shields equal the CLI's (`search-done.png`). Today that is `All 3901 plans covered · 1143 simulated`, `Perfect! 20/20 shields · No leaks · 210/350 cr`, `Pad 4 · Cannon Lv1` and `Pad 9 · Pulse Lv2`.
- **Adopt & watch** must start playing the CLI's winner, with a verdict equal to `node lab/cli.cjs run <link>` (`search-adopted.png`).

Chips number pads from 1, the CLI from 0. The page search has no run limit, so give the CLI one high enough to finish.
