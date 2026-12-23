---
name: verify-saucer-siege
description: Use before reporting a change to Saucer Siege as done, or to check its layout, controls, combat and offline downloads in Chrome, Chromium or WebKit.
---

# Verify Saucer Siege

## Launch

Run from the project root with [uv](https://docs.astral.sh/uv/getting-started/installation/). The first run installs the pinned Playwright library in the uv cache. If Chrome is installed, run this in Bash or PowerShell.

```sh
uv run --script .agents/skills/verify-saucer-siege/control.py launch
```

Without Chrome, install Playwright’s headless Chromium once and append `--engine chromium` to each command. This keeps the browser in Playwright’s cache and supports the same checks as Chrome.

```sh
uv run --no-project --with playwright==1.61.0 playwright install chromium --only-shell
uv run --script .agents/skills/verify-saucer-siege/control.py launch --engine chromium
```

If Chromium reports missing system libraries on Linux, add `--with-deps` to the install command. Installing system packages can require administrator access.

Each command opens the checkout in a fresh headless profile, checks readiness, captures the initial screen and closes the browser on exit. Expect a painted map, four towers, ten sites, 150 credits, 20 shields and an enabled Start wave button on wave 1/30. These checks open Classic with `?campaign=classic`. The bare address opens the campaign, and `drive arrival` covers it. A fresh checkout has no player data. Concurrent commands have separate evidence folders.

## Doctor

When anything looks wrong, run the read-only readiness check on the same target first.

```sh
uv run --script .agents/skills/verify-saucer-siege/control.py doctor
```

Read the printed folder's `actions.jsonl` for the browser version, Chrome or Chromium process IDs, page URL and counters. Compare `start.png` with the intended build. Append `--root ../other-checkout` to exercise another tree or `--live` for [the published game](https://briedle-labs.github.io/saucer-siege/). A ready page proves it loaded. To verify a particular release, also check its changed behavior on that target.

For a second browser engine, install Playwright WebKit once with `uv run --no-project --with playwright==1.61.0 playwright install webkit` and append `--engine webkit` to a drive. These checks simulate touch and viewport changes on the host computer. Record physical phone tests separately.

## Drive

Read the [feature map](features/README.md) and run the journeys covering the change. Use `node --test` for simulation changes as well. Those tests cover numerical outcomes without testing input or rendering. The browser journeys use taps and keys, rendered counters and screenshots. The mute check covers the control's state. Listen separately for audio changes.

```sh
uv run --script .agents/skills/verify-saucer-siege/control.py drive guide
uv run --script .agents/skills/verify-saucer-siege/control.py drive layout
uv run --script .agents/skills/verify-saucer-siege/control.py drive placement
uv run --script .agents/skills/verify-saucer-siege/control.py drive towers
uv run --script .agents/skills/verify-saucer-siege/control.py drive visibility
uv run --script .agents/skills/verify-saucer-siege/control.py drive battle
uv run --script .agents/skills/verify-saucer-siege/control.py drive targeting
uv run --script .agents/skills/verify-saucer-siege/control.py drive research
uv run --script .agents/skills/verify-saucer-siege/control.py drive swarm
uv run --script .agents/skills/verify-saucer-siege/control.py drive blitz
uv run --script .agents/skills/verify-saucer-siege/control.py drive performance
uv run --script .agents/skills/verify-saucer-siege/control.py drive checkpoint
uv run --script .agents/skills/verify-saucer-siege/control.py drive campaign
uv run --script .agents/skills/verify-saucer-siege/control.py drive experimental
uv run --script .agents/skills/verify-saucer-siege/control.py drive arrival
uv run --script .agents/skills/verify-saucer-siege/control.py drive retreat
uv run --script .agents/skills/verify-saucer-siege/control.py drive sectors
uv run --script .agents/skills/verify-saucer-siege/control.py drive bloom
uv run --script .agents/skills/verify-saucer-siege/control.py drive ember
uv run --script .agents/skills/verify-saucer-siege/control.py drive offline
uv run --script .agents/skills/verify-saucer-siege/control.py drive workshop
uv run --script .agents/skills/verify-saucer-siege/control.py drive team
```

Local guide, layout, tower visibility, download, workshop, team, Blitz, performance, sector selection, Experimental, arrival and save checks fetch the checkout’s actual files at a test origin. Other local checks open `index.html` directly. The test origin covers packaging and controls but cannot prove hosting, cache freshness or server headers. Repeat affected checks with `--live` after publishing.

## Evidence

Each run prints its directory under `%LOCALAPPDATA%/SaucerSiege-verify/<run-id>/` on Windows or the temporary directory elsewhere. Keep the action log, before and after screenshots, and downloaded files together. Check the exit code, the final pass entry, screenshots and the effects of each changed action. For a download, confirm both copies match, the original plays offline, the edited copy visibly changes, and the log reports zero web requests during offline play.

Use player controls for proof. Leave the simulation, timers and game handlers intact. Verify what a supposed offline or dry run actually does by observing its files and network activity.

- A drive that observed nothing fails. Zero rows or an empty table is a broken harness, not a pass.
- A check is trusted once it has gone red. Use `--root` with a checkout before the fix and confirm the same check fails for the intended reason.
- An entry point you could not reach is reported as unreached, with the command tried and the missing precondition, never as verified through another entry point.

## Cleanup

Cleanup runs in the command's `finally` blocks on success and failure. The context closes before the owned browser. Playwright removes the temporary profile and transient downloads. No port is opened for incoming connections. Verify the cleanup log entry and that the PNGs and log remain after exit. For an interrupted process, check the logged PID and its current identity before stopping only that run's process. Keep the evidence.

## Helpers

[control.py](control.py) implements all commands above. Use `uv run --script .agents/skills/verify-saucer-siege/control.py --help` for options. Add new journeys and matching feature entries together.

After each run, apply [Skill improvement](../../../CONTRIBUTING.md#skill-improvement). Preserve checks that expose game bugs.
