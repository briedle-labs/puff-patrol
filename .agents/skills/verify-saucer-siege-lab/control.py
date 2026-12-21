#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright==1.61.0"]
# ///
"""Prove Saucer Siege Lab works: its Node CLI, and lab.html in a disposable headless Chrome."""

import argparse
import base64
import datetime
import json
import math
import os
import re
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import Browser, Page, expect, sync_playwright

ROOT = Path(__file__).resolve().parents[3]
LIVE = "https://briedle-labs.github.io/saucer-siege/lab.html"
LOCAL = "https://lab.test/lab.html"
BEND = (252, 350)  # The road bend where the soldier stops the wave 5 Blink.
BOARD = (900, 576)
FILES = ["lab.html", "lab/runner.js", "lab/search.js", "lab/ui.js", "lab/cli.cjs", "lab/strikes.js"]

# The same legal single-Tesla campaign as Lab.tesla(), written against game.js alone.
DIRECT_TESLA = """
const rules = require('./rules.js'), Game = require('./game.js')
console.log(JSON.stringify(rules.sectors.vega.pads.map((_, pad) => {
  const g = Game.newGame('vega')
  Game.build(g, pad, 'storm')
  const row = { pad, perfectWaves: 0, firstLeakWave: null, spent: rules.gold - g.gold, waves: [] }
  for (let wave = 1; wave <= 10 && g.phase === 'ready'; wave++) {
    const gold = g.gold, pops = g.pops
    while (Game.upgrade(g, pad)) {}
    row.spent += gold - g.gold
    Game.start(g)
    let frames = 0
    while (g.phase === 'running') { Game.tick(g, 1 / 60); frames++ }
    row.waves.push({ wave, level: g.towers[pad].level, lost: g.waveDamage, kills: g.pops - pops, frames })
    if (g.waveDamage) row.firstLeakWave ??= wave
    else row.perfectWaves++
  }
  return { ...row, shields: g.lives, level: g.towers[pad].level }
})))
"""


def log(action: str, **observations) -> None:
    with (out / "actions.jsonl").open("a", encoding="utf-8") as file:
        print(json.dumps(dict(action=action, **observations)), file=file)


def node(name: str, *argv: str, script: str | None = None) -> dict | list:
    """Run `node lab/cli.cjs <argv>` (or an inline script) in the checkout and keep its stdout as <name>.json."""
    command = ["node", "-e", script, *argv] if script else ["node", "lab/cli.cjs", *argv]
    done = subprocess.run(command, cwd=root, capture_output=True, text=True, encoding="utf-8", timeout=120, check=False)
    (out / f"{name}.json").write_text(done.stdout, encoding="utf-8")
    log("node", name=name, argv=list(argv), exit=done.returncode, stderr=done.stderr[-500:])
    if done.returncode:
        summary = done.stdout.split('"summary": ', 1)[-1].split("\n", 1)[0] if '"summary"' in done.stdout else ""
        raise AssertionError(f"{name} exited {done.returncode}: {done.stderr.strip() or summary}")
    return json.loads(done.stdout)


def decode(hash: str) -> dict:
    """Read a #lab= link without the page's code."""
    data = hash.split("lab=", 1)[1]
    return json.loads(base64.urlsafe_b64decode(data + "=" * (-len(data) % 4)))


def capture(page: Page, name: str) -> None:
    page.screenshot(path=out / f"{name}.png")
    log(name, verdict=page.locator(".verdictMain").inner_text().split("\n")[:5])


def verdict(page: Page, badge: str, shields: str) -> None:
    expect(page.locator("#verdictBadge")).to_have_text(badge)
    expect(page.locator("#verdictShields")).to_have_text(shields)


def board_tap(page: Page, x: int, y: int, touch: bool = False) -> tuple[int, int]:
    """Tap the battlefield at board point (x, y) the way a player aims, and return the point the page should record.

    Chrome reports taps in whole CSS pixels, so aim at the whole pixel that lands closest to the target.
    On a phone one pixel spans about 2.5 board units, so the recorded point can differ from the target by one unit.
    """
    scene = page.locator("#scene")
    scene.scroll_into_view_if_needed()
    box = scene.bounding_box()

    def aim(target: int, origin: float, size: float, units: int) -> tuple[int, int]:
        to_board = lambda pixel: (pixel - origin) / size * units
        ideal = origin + target / units * size
        pixel = min((math.floor(ideal), math.ceil(ideal)), key=lambda c: abs(to_board(c) - target))
        return pixel, math.floor(to_board(pixel) + 0.5)  # The page rounds like Math.round.

    (px, bx), (py, by) = aim(x, box["x"], box["width"], BOARD[0]), aim(y, box["y"], box["height"], BOARD[1])
    log("board-tap", target=[x, y], client=[px, py], expect=[bx, by], units_per_pixel=BOARD[0] / box["width"], touch=touch)
    assert abs(bx - x) <= 1 and abs(by - y) <= 1, ("Tap cannot reach the target", bx, by)
    if touch:
        page.touchscreen.tap(px, py)
    else:
        page.mouse.click(px, py)
    return bx, by


def press(page: Page, selector: str, touch: bool = False) -> None:
    log("tap" if touch else "click", selector=selector)
    if touch:
        page.locator(selector).tap()
    else:
        page.locator(selector).click()


def cross_check(page: Page, name: str = "run-page") -> dict:
    """The page's verdict must equal the CLI replaying the page's own link."""
    hash = page.evaluate("location.hash")
    run = node(name, "run", hash)
    result, budget = run["result"], decode(hash)["budget"]
    expect(page.locator("#verdictShields")).to_have_text(f"{result['shields']}/20")
    expect(page.locator("#verdictKills")).to_have_text(f"{result['kills']} kills")
    expect(page.locator("#verdictBudget")).to_have_text(f"{result['spent']} / {budget}")
    log("cli-agrees", hash=hash, result=result)
    return run


def ready(page: Page) -> None:
    page.wait_for_function("typeof Lab === 'object' && typeof LabSearch === 'object'")
    expect(page.locator("#verdictBar")).to_have_attribute("data-state", re.compile("^(perfect|leaked)$"))
    expect(page.locator("#hashBanner")).to_be_hidden()
    expect(page.locator("#pads button")).to_have_count(10)
    page.evaluate("document.fonts.ready")
    page.wait_for_function("""() => {
        const c = document.querySelector('#scene')
        return c.width > 0 && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 !== 3 && v > 30)
    }""")
    log("ready", url=page.url, title=page.title(), revision=page.evaluate("Lab.revision"))


def open_page(browser: Browser, url: str, phone: bool = False) -> Page:
    """A new browser context is a clean profile: no storage, cookies or cache from earlier pages."""
    size = {"width": 390, "height": 844} if phone else {"width": 1366, "height": 900}
    ctx = browser.new_context(viewport=size, has_touch=phone, is_mobile=phone)
    contexts.append(ctx)
    ctx.route("**/*", serve)
    page = ctx.new_page()
    page.set_default_timeout(10000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    response = page.goto(url)
    assert response and response.ok, f"{url} returned {response and response.status}"
    ready(page)
    return page


def serve(route) -> None:
    """Serve the checkout at a test origin (or pass the live site through) and refuse every other request."""
    url = route.request.url
    if url.startswith(LIVE.rsplit("/", 1)[0] + "/") and args.live:
        return route.continue_()
    if url.startswith("https://lab.test/") and not args.live:
        path = (root / urlsplit(url).path.lstrip("/")).resolve()
        return route.fulfill(path=path) if path.is_relative_to(root) and path.is_file() else route.fulfill(status=404)
    external.append(url)
    route.abort()


def hero(page: Page) -> None:
    """Wave 5 Hero Drill: idle loses 2 shields to the Blink; ordering the soldier to the bend at frame 0 holds all 20."""
    verdict(page, "Leaked", "18/20")
    capture(page, "hero-idle")
    press(page, "#modeMove")
    expect(page.locator("#modeMove")).to_have_attribute("aria-pressed", "true")
    point = board_tap(page, *BEND)
    assert point == BEND, f"Desktop tap recorded {point}"
    expect(page.locator("#actionsList button").first).to_have_text("0.0s Move (252, 350)")
    verdict(page, "Perfect defense", "20/20")
    capture(page, "hero-moved")
    actions = decode(page.evaluate("location.hash"))["actions"]
    assert actions == [{"frame": 0, "kind": "move", "x": BEND[0], "y": BEND[1]}], actions
    assert cross_check(page)["result"]["perfect"]


def compare(page: Page) -> None:
    """Pin two equal-cost tactics, then restore each one and check its replay link."""
    idle = cross_check(page, "compare-idle")
    press(page, "#pinBtn")
    hero(page)
    moved = page.evaluate("location.hash")
    press(page, "#pinBtn")
    press(page, "#tabPins")
    expect(page.locator("#pinCount")).to_have_text("2")
    cards = page.locator("#pinsList .pinCard")
    expect(cards).to_have_count(2)
    expect(cards.last.locator(".pinDeltas")).to_contain_text("-2 shields")
    capture(page, "compare-moving")
    press(page, "#pinsList .pinCard:last-child .pinBtns button:text-is('Load')")
    verdict(page, "Leaked", "18/20")
    assert page.evaluate("location.hash") == idle["hash"]
    expect(cards.first.locator(".pinDeltas")).to_contain_text("+2 shields")
    capture(page, "compare-idle")
    press(page, "#pinsList .pinCard:first-child .pinBtns button:text-is('Load')")
    verdict(page, "Perfect defense", "20/20")
    assert page.evaluate("location.hash") == moved
    held = cross_check(page, "compare-held")
    assert held["result"]["spent"] == idle["result"]["spent"]
    press(page, "#pinClearBtn")
    expect(cards).to_have_count(0)
    expect(page.locator("#pinsEmpty")).to_be_visible()
    capture(page, "compare-cleared")


def share(page: Page) -> None:
    """Send the held drill to a friend: a clean phone profile loads it, retakes it by touch and watches it to the end."""
    hero(page)
    sent = page.evaluate("location.hash")
    press(page, "#shareBtn")
    expect(page.locator("#shareDialog")).to_be_visible()
    expect(page.locator("#shareSummary")).to_contain_text("1 timed input · Perfect (20/20 shields)")
    url = page.locator("#shareUrl").input_value()
    assert url.endswith(sent), (url, sent)
    capture(page, "share-dialog")

    friend = open_page(browser, url, phone=True)
    expect(friend.locator("#toast")).to_have_text("Loaded shared link · 1 timed input")
    verdict(friend, "Perfect defense", "20/20")
    assert friend.evaluate("location.hash") == sent
    capture(friend, "friend-loaded")
    press(friend, "#clearActionsBtn", touch=True)
    verdict(friend, "Leaked", "18/20")
    press(friend, "#modeMove", touch=True)
    x, y = board_tap(friend, *BEND, touch=True)
    expect(friend.locator("#actionsList button").first).to_have_text(f"0.0s Move ({x}, {y})")
    verdict(friend, "Perfect defense", "20/20")
    actions = decode(friend.evaluate("location.hash"))["actions"]
    assert actions == [{"frame": 0, "kind": "move", "x": x, "y": y}], actions
    capture(friend, "friend-retaken")

    frames = cross_check(friend)["result"]["frames"]
    press(friend, "#speedBtn", touch=True)
    press(friend, "#speedBtn", touch=True)
    expect(friend.locator("#speedBtn")).to_have_text("4×")
    press(friend, "#playBtn", touch=True)
    expect(friend.locator("#playLabel")).to_have_text("Pause")
    friend.wait_for_timeout(1500)
    capture(friend, "friend-watching")
    expect(friend.locator("#playLabel")).to_have_text("Replay", timeout=90000)
    end = f"{frames / 60:.1f}s"
    expect(friend.locator("#timeReadout")).to_have_text(f"{end} / {end}")
    expect(friend.locator("#liveShields")).to_have_text("20")
    expect(friend.locator("#liveLeft")).to_have_text("0")
    expect(friend.locator("#callout")).to_have_text("Perfect replay! All 20 shields saved")
    capture(friend, "friend-replayed")
    stored = [o for o in friend.context.storage_state()["origins"] if o["localStorage"]]
    log("friend-storage", origins=stored)
    assert not stored, f"The shared link wrote local storage: {stored}"


def search(page: Page) -> None:
    """Find defense on the Hero Drill must report full coverage and the CLI's winner, then adopt and play it."""
    verdict(page, "Leaked", "18/20")
    found = node("find-page", "find", page.evaluate("location.hash"), "1000000")
    assert found["tested"] > 0 and found["total"] > 0 and found["exhaustive"], "Empty or partial CLI search"
    press(page, "#quickSearchBtn")
    expect(page.locator("#tabSearch")).to_have_attribute("aria-selected", "true")
    page.wait_for_timeout(500)
    capture(page, "search-running")
    badge = page.locator("#searchCoverageBadge")
    expect(badge).to_have_text(f"All {found['total']} plans covered · {found['tested']} simulated", timeout=180000)
    chips = [f"Pad {int(pad) + 1} · {name} Lv{level}"
             for name, level, pad in re.findall(r"(\w+) L(\d) on pad (\d+)", found["best"]["defense"])]
    assert chips, found["best"]["defense"]
    expect(page.locator(".winnerTowerChip")).to_have_text(chips)
    best = found["best"]["result"]
    expect(page.locator("#searchWinnerSummary")).to_contain_text(f"{best['shields']}/20 shields")
    capture(page, "search-done")
    press(page, "#adoptWatchBtn")
    expect(page.locator("#playLabel")).to_have_text("Pause")
    adopted = decode(page.evaluate("location.hash"))["towers"]
    assert adopted == found["best"]["scenario"]["towers"], adopted
    cross_check(page)
    capture(page, "search-adopted")


def tesla() -> None:
    """The CLI's 10-pad single-Tesla sweep must cover every Vega pad and match game.js ticked directly."""
    rows = node("tesla", "tesla")["rows"]
    direct = node("tesla-direct", script=DIRECT_TESLA)
    assert len(direct) == 10 and all(r["waves"] for r in direct), "Direct engine sweep is empty"
    assert len(rows) == len(direct) and all(r["waves"] for r in rows), f"CLI covered {len(rows)} pads"
    keys = ["pad", "perfectWaves", "firstLeakWave", "shields", "spent", "level", "waves"]
    for cli, engine in zip(rows, direct, strict=True):
        assert {k: cli[k] for k in keys} == {k: engine[k] for k in keys}, (cli["pad"], cli, engine)
        assert (cli["breach"] or {}).get("wave") == cli["firstLeakWave"], cli
    best = max(rows, key=lambda r: r["perfectWaves"])
    log("tesla", pads=len(rows), waves=sum(len(r["waves"]) for r in rows), best=best["pad"], perfect=best["perfectWaves"])
    print(f"tesla: {len(rows)} pads, {sum(len(r['waves']) for r in rows)} waves match game.js; best pad {best['pad']} keeps {best['perfectWaves']} perfect")


def strikes() -> None:
    """100 strike timings branched from one boss-barrier snapshot must each match a replay from frame 0."""
    sweep = node("strikes", "strikes")
    timings = sweep["timings"]
    assert len(timings) == 100 and all(t["matches"] for t in timings), "Snapshot branches disagree with replays"
    assert {w["held"] for w in sweep["windows"]} == {True, False}, sweep["windows"]
    for kind in ("held", "fell"):
        example = sweep["examples"][kind]
        replay = node(f"strikes-{kind}", "run", example["hash"])["result"]
        assert replay == example["result"], (kind, replay, example["result"])
        assert (replay["shields"] > 0) == (kind == "held"), (kind, replay)
    idle = node("strikes-none", "run", sweep["noStrike"]["hash"])["result"]
    assert idle == sweep["noStrike"]["result"] and not idle["shields"], idle
    held = sum(t["held"] for t in timings)
    log("strikes", barrier=sweep["barrier"], held=held, fell=len(timings) - held)
    print(f"strikes: barrier at frame {sweep['barrier']}, {held} hold, {len(timings) - held} fall, all 100 match replays")


def doctor() -> str:
    """Read-only: tools, files, CLI entry and the rules revision the page will run."""
    version = subprocess.run(["node", "--version"], capture_output=True, text=True, check=False).stdout.strip()
    missing = [f for f in FILES if not (root / f).is_file()]
    usage = subprocess.run(["node", "lab/cli.cjs"], cwd=root, capture_output=True, text=True, check=False)
    revision = subprocess.run(["node", "-p", "require('./lab/runner.js').revision"], cwd=root,
                              capture_output=True, text=True, check=False).stdout.strip()
    log("doctor", node=version, root=str(root), missing=missing, cli_exit=usage.returncode,
        cli_usage=usage.stderr.strip(), revision=revision)
    print(f"node {version}, rules {revision}, root {root}")
    assert version.startswith("v") and int(version[1:].split(".")[0]) >= 22, f"Need Node 22 or newer, got {version}"
    assert revision, "Could not read the rules revision"
    assert not missing, f"Missing {missing}"
    assert usage.returncode == 2 and usage.stderr.startswith("Usage:"), usage.stderr
    return revision


def main() -> None:
    global browser
    revision = doctor() if args.command == "doctor" else None
    cli = {"tesla": tesla, "strikes": strikes}
    for feature in args.features:
        if feature in cli:
            cli[feature]()
    pages = [f for f in args.features if f not in cli]
    if args.command in ("doctor", "launch") or pages:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="chrome")
            pids = [p["id"] for p in browser.new_browser_cdp_session().send("SystemInfo.getProcessInfo")["processInfo"]]
            log("launch", browser=browser.version, pids=pids)
            try:
                for feature in pages or ["start"]:
                    page = open_page(browser, LIVE if args.live else LOCAL)
                    capture(page, "start" if feature == "start" else f"{feature}-start")
                    if revision:
                        page_revision = page.evaluate("Lab.revision")
                        assert page_revision == revision, f"Page runs rules {page_revision}, this checkout {revision}"
                    if feature != "start":
                        journeys[feature](page)
                    assert not errors, errors
                    assert not external, f"External requests: {external}"
                    log("passed", feature=feature)
            except Exception as exc:
                log("failure", reason=str(exc)[:2000], errors=errors, external=external)
                for i, ctx in enumerate(contexts):
                    for page in ctx.pages:
                        page.screenshot(path=out / f"failure-{i}.png")
                raise
            finally:
                for ctx in contexts:
                    ctx.close()
                browser.close()
                log("cleanup", disconnected=not browser.is_connected())
    log("pass")
    print("PASS", args.command, *args.features)


if __name__ == "__main__":
    journeys = {"hero": hero, "compare": compare, "share": share, "search": search}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["doctor", "launch", "drive"])
    parser.add_argument("features", nargs="*", metavar="feature", help="tesla, strikes, hero, compare, share or search")
    parser.add_argument("--root", type=Path, default=ROOT, help="Checkout whose CLI runs and whose files lab.test serves (default: this one)")
    parser.add_argument("--live", action="store_true", help=f"Open {LIVE} instead of lab.test; the CLI still runs from --root")
    args = parser.parse_args()
    if (args.command == "drive") != bool(args.features):
        parser.error("Only drive takes features and needs at least one.")
    if unknown := set(args.features) - {"tesla", "strikes", *journeys}:
        parser.error(f"Unknown feature {sorted(unknown)}")
    root = args.root.resolve()
    errors: list[str] = []
    external: list[str] = []
    contexts: list = []
    browser: Browser
    evidence = Path(os.getenv("LOCALAPPDATA", tempfile.gettempdir())) / "SaucerSiegeLab-verify"
    evidence.mkdir(exist_ok=True)
    out = Path(tempfile.mkdtemp(prefix=datetime.datetime.now().strftime("%Y%m%d-%H%M%S-"), dir=evidence))
    print(out, flush=True)
    main()
