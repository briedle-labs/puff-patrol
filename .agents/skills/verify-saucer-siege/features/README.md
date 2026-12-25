# Saucer Siege verification map

Run each drive as `uv run --script .agents/skills/verify-saucer-siege/control.py drive <name>` from the project root. Each starts a fresh, unmodified game with the [launch resources](../SKILL.md#launch). Run multi-minute drives (`campaign`, `endurance`, `bloom`, `ember`) in separate commands rather than chaining them past a 10-minute command timeout.

| Player journey | Drives |
| --- | --- |
| [Open the guide and clear the first wave](sectors.md) | `guide` |
| [See the board at every size in the tower game](layout.md) | `layout` |
| [Play the campaign and keep every save](campaign.md) | `campaign`, `retreat` |
| [Undo, reload and retry in the tower game](towergame.md) | `checkpoint`, `endurance` |
| [Find, drag, rotate, upgrade and sell towers](towers.md) | `visibility`, `placement`, `towers`, `checkpoint` |
| [Pause, change speed and fire a strike](battle.md) | `battle`, `targeting` |
| [Play a one-wave score challenge](blitz.md) | `blitz`, `performance` |
| [Try a perfect Swarm in the tower game](swarm.md) | `swarm` |
| [Choose tech, evolve towers and fight bosses in the tower game](towergame.md) | `research`, `endurance` |
| [Fill the screen with the battlefield, whichever way the phone is held](battlefield.md) | `battlefield`, `arrival` |
| [Open a texted link, an old save or a shared run and come back](arrival.md) | `arrival` |
| [Switch and play sectors in the tower game](sectors.md) | `sectors`, `bloom`, `ember` |
| [Speak a note to the makers](campaign.md) | `voice` |
| [Download, edit and share the game](offline.md) | `offline`, `workshop`, `team` |

Inspect the named screenshots even on a passing run. If a price or wave changes intentionally, update the expected outcomes from the new rules and check them through the controls. Standalone `hero.html` has no automated drive yet.
