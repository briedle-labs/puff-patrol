# Boss-barrier snapshots

`node lab/cli.cjs strikes` pits wave 12's Mothership against five towers and the soldier. From one snapshot on the frame the barrier rises, it branches 100 strikes on different frames and compares each final state with a replay from frame 0. It exits 1 if any disagree. Today: barrier at 24.4s (frame 1466), 11 hold, 89 fall, 100 of 100 match.

`drive strikes` requires exit 0, 100 matching timings, and windows that include both holding and falling (`strikes.json`). It then runs the held, fallen and no-strike `#lab=` hashes in new processes. Each must equal the sweep's result, with shields above 0 only for the held one.

A snapshot that shares state with its branches can loop forever. The drive's 120 s timeout turns that hang into a failure.
