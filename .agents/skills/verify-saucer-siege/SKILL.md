---
name: verify-saucer-siege
description: Use before reporting a change to Saucer Siege as done, or to drive Saucer Siege in Chrome, Chromium or WebKit and check its layout, controls, combat and offline downloads.
---

# Verify Saucer Siege

## Launch

Run from the project root with [uv](https://docs.astral.sh/uv/getting-started/installation/). The default engine is installed Chrome.

```sh
uv run --script .agents/skills/verify-saucer-siege/control.py launch
```

For another engine, install it once and append `--engine chromium` (honors `E2E_CHROMIUM` when set) or `--engine webkit` to each command. On Linux, add `--with-deps` if system libraries are missing (may need administrator access).

```sh
uv run --no-project --with playwright==1.61.0 playwright install chromium --only-shell
uv run --no-project --with playwright==1.61.0 playwright install webkit
```

Every command snapshots `--root`, opens a fresh headless profile, checks readiness, saves `start.png` and closes the browser. Expect a painted map, four towers, ten sites, 150 credits, 20 shields and Start wave enabled on wave 1/30. `launch`, `doctor` and the tower-game drives open `?campaign=classic`; the campaign's own drives continue from there to the bare address.

## Doctor

If anything looks wrong, first run `doctor` in place of `launch` on the same target. Check the browser version and page URL in `actions.jsonl`, and compare `start.png` with the intended build.

`--root ../other-checkout` tests another tree. `--live` tests [the published game](https://briedle-labs.github.io/saucer-siege/). Readiness only proves the page loaded, so verify a release by its changed behavior on that target.

## Drive

Run every journey in the [feature map](features/README.md) that covers the change. For simulation changes also run `node --test`, which doesn't test input or rendering.

```sh
uv run --script .agents/skills/verify-saucer-siege/control.py drive layout
```

Run long 30-wave and campaign drives (`campaign`, `endurance`, `bloom`, `ember` — each takes several minutes on cloud CPUs) in individual commands rather than chaining them together past a 10-minute per-command timeout.

Not covered:

- **Phones.** Touch and viewports are simulated. Record physical phone tests separately.
- **Sound.** Drives check only the mute control. Listen to audio changes.
- **Hosting.** Local drives use a startup snapshot of `index.html` over `file://` or `https://game.test/`, which can't prove hosting, cache freshness or server headers. Repeat affected checks with `--live` after publishing.
- **Standalone drills and missions.** `hero.html` has no automated drive here; `lab.html` and `missions.html` belong to `verify-saucer-siege-lab`.

## Evidence

Each run prints its folder: `%LOCALAPPDATA%\saucer-siege-verify\<run-id>\` on Windows or `~/.cache/saucer-siege-verify/<run-id>/` on Linux (`$XDG_CACHE_HOME/saucer-siege-verify/<run-id>/` when set). Check the exit code, the final `pass` entry in `actions.jsonl`, the screenshots and the effect of each changed action. Keep the folder.

- Use player controls for proof. Leave the simulation, timers and game handlers intact.
- Verify what an offline or dry run did from its files and network activity.
- A drive that observed nothing fails. Zero rows or an empty table is a broken harness.
- Trust a check only once it has gone red. Run it with `--root` on a checkout before the fix and confirm it fails for the intended reason.
- Report an entry point you couldn't reach as unreached, with the command tried and the missing precondition, never as verified through another one.

## Cleanup

Cleanup is automatic on success and failure. Confirm the `cleanup` log entry and that the evidence remains. After an interrupted run, check each PID from the `launch` entry's `pids` list and stop only that run's browser process—never kill processes by name (`--engine webkit` logs no PIDs):

- **Windows PowerShell (not run on Windows):** `Get-Process -Id <pid>` then `Stop-Process -Id <pid>`
- **Linux:** `ps -p <pid> -o pid,comm,args` then `kill <pid>`

## Helpers

Add new journeys to [control.py](control.py) together with their feature entries.

After each run, apply [Skill improvement](../../../CONTRIBUTING.md#skill-improvement). Preserve checks that expose game bugs.
