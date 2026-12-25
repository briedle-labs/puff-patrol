# Compare a single change

`drive compare` pins the default Hero Drill, makes the [soldier move](takeover.md), pins again and opens **Compare**.

- The leaking card shows `-2 shields`. After loading it, the moved card shows `+2 shields` (`compare-moving.png`, `compare-idle.png`).
- Each load restores that setup's exact URL fragment, and separate CLI runs give both the same cost.
- Clearing removes both cards (`compare-cleared.png`).

Pins are newest first and last only while the page stays open. A leaking card shows its absolute shield count (`18/20`), while a perfect card shows `Perfect`. Signed differences are relative to the current setup.

## Compare defenders

**Compare my wave** gives every affordable defender the same site and fleet. All aim at First, with no hero or timed orders.

`drive arsenal` uses a phone layout. It tries the armor example (checking `Shock Team` `20/20` vs `Cannon Lv3` `8/20`), returns to the original wave, cuts the budget to 200 credits and checks every price. Check the two prices and shield counts in `arsenal-best.png`, and that the existing pin remains in `arsenal-budget.png`. Switch sites by hand to see range change the answer.
