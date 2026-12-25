#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright==1.61.0"]
# ///
"""Exercise Saucer Siege through browser controls in a new disposable profile."""

import argparse
import contextlib
import datetime
import json
import os
import re
import shutil
import signal
import tempfile
import time
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import JSHandle, Page, TimeoutError, expect, sync_playwright

ROOT = Path(__file__).resolve().parents[3]
LIVE = "https://briedle-labs.github.io/saucer-siege/"
TOWERS = "?campaign=classic"
ACTION_TIMEOUT_MS = 5000
NAVIGATION_TIMEOUT_MS = 15000
SIZES = [(844, 390), (667, 375), (568, 320), (740, 360), (1024, 512),
         (320, 568), (360, 640), (390, 844), (430, 932), (540, 720),
         (600, 780), (640, 800), (720, 720), (768, 1024), (851, 720), (1024, 900), (1366, 768),
         (1424, 1314), (1852, 1708), (1920, 1080)]


def configure_timeouts(target) -> None:
    """Keep interaction checks crisp while giving cold browser loads time to start."""
    target.set_default_timeout(ACTION_TIMEOUT_MS)
    target.set_default_navigation_timeout(NAVIGATION_TIMEOUT_MS)


def chromium_launch_options(engine: str, env=None) -> dict[str, str]:
    """Use installed Chrome when asked, or a preinstalled Chromium binary via E2E_CHROMIUM."""
    if engine == "chrome":
        return {"channel": "chrome"}
    source = os.environ if env is None else env
    executable = source.get("E2E_CHROMIUM")
    return {"executable_path": executable} if executable else {}


def evidence_root(env=None) -> Path:
    """Keep evidence under %LOCALAPPDATA% on Windows and ~/.cache on Linux/macOS."""
    source = os.environ if env is None else env
    if local := source.get("LOCALAPPDATA"):
        base = Path(local)
    elif xdg := source.get("XDG_CACHE_HOME"):
        base = Path(xdg)
    else:
        base = Path.home() / ".cache"
    return base / "saucer-siege-verify"


site_root: Path | None = None
errors: list[str] = []


def capture(page: Page, name: str) -> None:
    """Keep the action log, visible counters and matching screenshot together."""
    page.screenshot(path=out / f"{name}.png")
    hud = page.locator(".siege-hud" if page.locator(".siege-hud").count() else ".hud")
    log(name, hud=hud.inner_text().splitlines())


def log(action: str, **observations) -> None:
    with (out / "actions.jsonl").open("a", encoding="utf-8") as file:
        print(json.dumps(dict(action=action, **observations)), file=file)


def doctor(page: Page, credits: int = 150) -> None:
    expect(page).to_have_title("Saucer Siege · Tower Defense")
    expect(page.locator("#wave")).to_have_text("1/30")
    expect(page.locator("#gold")).to_have_text(str(credits))
    expect(page.locator("#lives")).to_have_text("20")
    expect(page.locator("#shop .card")).to_have_count(4)
    expect(page.locator("#pads button")).to_have_count(10)
    expect(page.locator("#start")).to_be_enabled()
    page.evaluate("document.fonts.ready")
    page.wait_for_function("""() => {
        const scene = document.querySelector('#scene')
        const first = document.querySelector('#pad0').getBoundingClientRect()
        const box = scene.getBoundingClientRect()
        const x = (first.left + first.width/2 - box.left) * scene.width/box.width
        const y = (first.top + first.height/2 - box.top) * scene.height/box.height
        const center = scene.getContext('2d').getImageData(x-2,y-2,4,4).data
        return center.some((v,i) => i%4 !== 3 && v > 30)
    }""")
    log("ready", url=page.url, credits=credits)


def layout(page: Page) -> None:
    for w, h in SIZES:
        page.set_viewport_size(dict(width=w, height=h))
        capture(page, f"layout-{w}x{h}")
        board = page.locator("#board").bounding_box()
        main = page.locator("main").bounding_box()
        log("layout", width=w, height=h, board=board, main=main)
        print(f"{w}x{h}: board {board['width']:.0f}x{board['height']:.0f}, content {main['height']/h:.0%}")
        assert abs(board["height"] - .64 * board["width"]) < 1, "Stretched map"
        assert main["x"] >= 0 and main["x"] + main["width"] <= w + 1
        if 1 <= w/h <= 1.15:
            assert main["height"] >= h*.82 and board["width"] >= w*.83, "Excess letterboxing"
        for key in ("#scene", "#start", "#strike", "#speed", "#swarm", "#shop", "#remix", "#download", "#invite", "#pause", "#blitz", "#map"):
            expect(page.locator(key)).to_be_in_viewport(ratio=.99, timeout=1000)
        # A 600 px window is a tablet in every rule, so only narrower ones get the phone's short labels.
        short = page.locator("#remix").evaluate("node => getComputedStyle(node, '::after').content !== 'none'")
        assert short == (w < 600), f"{w}x{h} mixes phone and tablet styles"
        for key in ("#start", "#strike", "#speed", "#swarm", "#shop .card:first-child", "#pad0"):
            size = page.locator(key).bounding_box()
            assert min(size["width"], size["height"]) >= 32, (key, size)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Sideways scrolling"
        for pad in page.locator("#pads button").all():
            assert pad.evaluate("""b => {
                const r=b.getBoundingClientRect()
                return document.elementFromPoint(r.x+r.width/2, r.y+r.height/2) === b
            }"""), "Build site is obscured"


def placement(page: Page) -> None:
    """Dragging over a site previews the range and buys only on release."""
    page.set_viewport_size(dict(width=844, height=390))
    def drag(to: str) -> None:
        card = page.locator("#cannon").bounding_box()
        target = page.locator(to).bounding_box()
        page.mouse.move(card["x"] + card["width"]/2, card["y"] + card["height"]/2)
        page.mouse.down()
        page.mouse.move(target["x"] + target["width"]/2, target["y"] + target["height"]/2, steps=7)
        expect(page.locator("#gold")).to_have_text("150")
        capture(page, "drag-" + to[1:])
        page.mouse.up()
    drag("#logo")
    expect(page.locator("#gold")).to_have_text("150")
    drag("#pad2")
    expect(page.locator("#gold")).to_have_text("60")
    expect(page.locator("#pad2")).to_have_accessible_name("Cannon, level 1 site 3")
    tap(page, "#pad2")
    expect(page.locator("#buyLevel")).to_be_in_viewport(ratio=.99)
    capture(page, "landscape-upgrade")
    tap(page, "#cancel")
    tap(page, "#swarm")
    expect(page.locator("#swarmText")).to_have_text("Best ×5", timeout=12000)
    page.set_viewport_size(dict(width=390, height=844))
    expect(page.locator("#start")).to_be_in_viewport(ratio=.99)
    expect(page.locator("#wave")).to_have_text("2/30", timeout=15000)
    expect(page.locator("#gold")).to_have_text("128")
    capture(page, "rotated")
    if args.engine != "webkit":
        # Playwright's touchscreen exposes taps. Chromium also supports a held finger.
        finger = page.context.new_cdp_session(page)
        card, site = [page.locator(selector).bounding_box() for selector in ("#dart", "#pad6")]
        for event, box in (("touchStart", card), ("touchMove", site), ("touchEnd", None)):
            points = [] if not box else [dict(x=box["x"] + box["width"]/2, y=box["y"] + box["height"]/2)]
            finger.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": points})
        finger.detach()
        expect(page.locator("#pad6")).to_have_accessible_name("Pulse, level 1 site 7")
        expect(page.locator("#gold")).to_have_text("68")
        capture(page, "finger-drop")


def tap(page: Page, selector: str) -> None:
    log("tap", selector=selector)
    page.locator(selector).tap()


def press(page: Page, key: str) -> None:
    log("press", key=key)
    page.keyboard.press(key)


def towers(page: Page) -> None:
    page.set_viewport_size(dict(width=390, height=844))
    tap(page, "#start")
    expect(page.locator("#toast")).to_contain_text("Build a tower")
    for key, name in enumerate(("Pulse", "Cannon", "Cryo", "Tesla"), 1):
        press(page, str(key))
        expect(page.locator('[aria-pressed="true"] .name')).to_have_text(name)
        press(page, "Escape")
        expect(page.locator('[aria-pressed="true"]')).to_have_count(0)
    tap(page, "#dart")
    tap(page, "#pad0")
    expect(page.locator("#gold")).to_have_text("90")
    tap(page, "#pad0")
    expect(page.locator("#aim_first")).to_have_attribute("aria-pressed", "true")
    tap(page, "#aim_last")
    tap(page, "#aim_weakest")
    expect(page.locator("#aim_weakest")).to_have_attribute("aria-pressed", "true")
    tap(page, "#undo")
    tap(page, "#pad0")
    expect(page.locator("#aim_last")).to_have_attribute("aria-pressed", "true")
    tap(page, "#buyLevel")
    expect(page.locator("#aim_last")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#shopTitle")).to_have_text("Pulse · Lv 2")
    expect(page.locator("#gold")).to_have_text("30")
    capture(page, "upgrade")
    tap(page, "#upgrade button:has-text('Sell')")
    expect(page.locator("#gold")).to_have_text("120")
    expect(page.locator("#pad0")).to_have_accessible_name("Empty site 1")
    tap(page, "#pad0")
    tap(page, "#cannon")
    expect(page.locator("#pad0")).to_have_accessible_name("Cannon, level 1 site 1")
    expect(page.locator("#gold")).to_have_text("30")
    capture(page, "rebuild")


def tower_pixels(page: Page, pads: list[int]) -> JSHandle:
    """Keep the empty and built versions in the browser at the same physical resolution."""
    return page.evaluate_handle("""pads => {
        const scene = document.querySelector('#scene')
        const view = scene.getBoundingClientRect()
        const scale = scene.width / view.width
        const size = Math.round(100 * scene.width / 900)
        const c = scene.getContext('2d')
        return pads.map(pad => {
            const site = document.querySelector('#pad'+pad).getBoundingClientRect()
            const x = (site.left + site.width/2 - view.left) * scale
            const y = (site.top + site.height/2 - view.top) * scale
            return c.getImageData(x-size/2,y-size/2,size,size).data
        })
    }""", pads)


def visibility(page: Page) -> None:
    """Build each tower, compare with the empty sites and check the touch targets."""
    tap(page,"#remix")
    tap(page,"#presets button:nth-child(2)")
    tap(page,"#actions button:first-child")
    expect(page.locator("#gold")).to_have_text("500")
    team = [(0,"dart","Pulse"),(2,"cannon","Cannon"),(5,"frost","Cryo"),(8,"storm","Tesla")]
    pads = [pad for pad,_,_ in team]
    sizes = [(1366,768),(390,844),(568,320),(1852,1708)]
    empty: dict[int, JSHandle] = {}
    for width,height in sizes:
        page.set_viewport_size(dict(width=width,height=height))
        capture(page, f"empty-{width}")
        empty[width] = tower_pixels(page,pads)
    for pad,tower,_ in team:
        tap(page,"#"+tower)
        tap(page,f"#pad{pad}")
    expect(page.locator("#gold")).to_have_text("160")
    page.wait_for_timeout(550)  # Let the build sparks fade before sampling.
    for width,height in sizes:
        page.set_viewport_size(dict(width=width,height=height))
        capture(page, f"defense-{width}")
        built = tower_pixels(page,pads)
        coverage = page.evaluate("""([empty,built]) => built.map((after,k) => {
            const before = empty[k]
            if (before.length !== after.length) throw Error('Canvas resized during measurement')
            let changed = 0
            for (let i=0; i<after.length; i+=4) {
                const delta = Math.abs(before[i]-after[i]) + Math.abs(before[i+1]-after[i+1])
                    + Math.abs(before[i+2]-after[i+2]) + Math.abs(before[i+3]-after[i+3])
                if (delta > 40) changed++
            }
            return changed / (after.length / 4)
        })""", [empty[width],built])
        built.dispose()
        empty[width].dispose()
        for (pad,_,name),ink in zip(team,coverage,strict=True):
            site = page.locator(f"#pad{pad}")
            expect(site).to_have_accessible_name(f"{name}, level 1 site {pad+1}")
            log("tower-ink",tower=name,width=width,fraction=round(ink,3))
            assert .5 < ink < .96, (width,name,ink)
        if width in (390,1366):
            offset = page.locator("#board").bounding_box()["width"] * .049
            for pad,_,name in team:
                site = page.locator(f"#pad{pad}").bounding_box()
                page.touchscreen.tap(site["x"] + site["width"]/2 + offset, site["y"] + site["height"]/2)
                expect(page.locator("#shopTitle")).to_have_text(name + " · Lv 1")
                tap(page,"#cancel")
    tap(page,"#speed")
    tap(page,"#speed")
    tap(page,"#start")
    expect(page.locator("#wave")).to_have_text("2/30", timeout=20000)
    capture(page,"after-fire")


SKIP_SNAPSHOT = frozenset({".git", ".agents", ".claude", "node_modules", "__pycache__"})


def snapshot_site(source: Path, destination: Path) -> Path:
    """Copy the local game tree once at startup so mid-run workspace edits cannot skew a journey."""
    src = source.resolve()
    dst = destination.resolve()
    out_dir = dst.parent

    def ignore(folder: str, names: list[str]) -> set[str]:
        here = Path(folder).resolve()
        skip = {name for name in names if name in SKIP_SNAPSHOT}
        for name in names:
            child = here / name
            if child == out_dir or child == dst:
                skip.add(name)
        return skip

    shutil.copytree(src, dst, ignore=ignore)
    return dst


def local_files(page: Page, site: Path | None = None) -> str:
    root = (site or site_root or args.root).resolve()

    def serve(route):
        path = (root / urlsplit(route.request.url).path.lstrip("/")).resolve()
        if path.is_relative_to(root) and path.is_file():
            route.fulfill(path=path)
        else:
            route.fulfill(status=404)
    page.route("https://game.test/**", serve)
    return "https://game.test/index.html"


def disconnect(page: Page) -> list[str]:
    page.unroute_all()
    requests = []
    # Playwright WebKit's offline setting also rejects local file navigation.
    if args.engine != "webkit":
        page.context.set_offline(True)
    else:
        page.route(re.compile("^https?://"), lambda route: route.abort("internetdisconnected"))
    page.on("request", lambda req: requests.append(req.url) if req.url.startswith("http") else None)
    return requests


def offline(page: Page) -> None:
    downloads = []
    for button in ("#download", "#saveRemix"):
        if downloads:
            tap(page, "#remix")
            tap(page, "#sourceLesson")
            expect(page.get_by_role("link", name="View code on GitHub")).to_have_attribute(
                "href", "https://github.com/briedle-labs/saucer-siege")
            capture(page, "source-lesson")
            tap(page, "#actions button:first-child")
            capture(page, "remix")
        with page.expect_download(timeout=15000) as saved:
            tap(page, button)
        assert saved.value.suggested_filename == "Saucer Siege.html"
        file = out / f"copy-{len(downloads)}.html"
        saved.value.save_as(file)
        downloads.append(file.read_bytes())
    assert downloads[0] == downloads[1] and b"const RULES" in downloads[0]
    requests = disconnect(page)
    page.goto(file.as_uri() + TOWERS)
    doctor(page)
    expect(page.locator("#download")).to_have_count(0)
    tap(page, "#campaign")
    expect(page.locator(".siege-mode")).to_have_text("Standard")
    assert page.url == file.as_uri(), page.url
    page.goto(file.as_uri() + "?campaign=veteran")
    start_veteran(page)
    tap(page, GO)
    expect(page.locator(".siege-hero h3")).to_contain_text(re.compile(r"[1-9]\d* of \d+ merit"), timeout=20000)
    capture(page, "offline-veteran")
    page.goto(file.as_uri() + TOWERS)
    doctor(page)
    tap(page, "#cannon")
    tap(page, "#pad0")
    tap(page, "#speed")
    tap(page, "#speed")
    tap(page, "#start")
    expect(page.locator("#wave")).to_have_text("2/30", timeout=20000)
    capture(page, "offline-wave")
    edited = out / "remix.html"
    edited.write_bytes(downloads[0].replace(b"gold: 150", b"gold: 500", 1))
    page.goto(edited.as_uri() + TOWERS)
    doctor(page, 500)
    for i, tower in enumerate(("dart", "cannon", "frost", "storm")):
        tap(page, f"#{tower}")
        tap(page, f"#pad{i}")
    expect(page.locator("#gold")).to_have_text("160")
    capture(page, "edited")
    log("offline", web_requests=requests, bytes=len(downloads[0]),
        network="offline" if args.engine != "webkit" else "http-blocked")
    assert not requests, requests


def workshop(page: Page) -> None:
    """Make a setup, share it and reopen both the file and a second-generation copy."""
    tap(page, "#dart")
    tap(page, "#pad0")
    tap(page, "#remix")
    expect(page.locator("#presets button")).to_have_count(5, timeout=1800)
    tap(page, "#presets button:nth-child(2)")
    expect(page.locator("#credits")).to_have_value("500")
    page.locator("#credits").focus()
    press(page, "ArrowRight")
    expect(page.locator("output[for=credits]")).to_have_text("501")
    press(page, "ArrowLeft")
    page.locator("#sectorPicker").select_option("bloom")
    page.locator("#shields").fill("5")
    page.locator("#kills").fill("4")
    log("edit-settings", sector="bloom", gold=500, lives=5, charge=4)
    for width, height in [(1366,768),(390,844),(320,568),(844,390),(568,320)]:
        page.set_viewport_size(dict(width=width,height=height))
        capture(page,f"lab-{width}")
        for target in ("#credits", "#shields", "#kills", "#saveRemix", "#sourceLesson", "#shareSetup"):
            expect(page.locator(target)).to_be_in_viewport(ratio=.99,timeout=1200)
        assert page.locator("#modal").evaluate("el => el.scrollWidth <= el.clientWidth")
    tap(page,"#sourceLesson")
    expect(page.get_by_role("link",name="View code on GitHub")).to_have_attribute(
        "href","https://github.com/briedle-labs/saucer-siege")
    tap(page,"#actions button:first-child")
    tap(page,"#shareSetup")
    url = page.locator("#shareUrl").input_value()
    assert url == LIVE + "#remix=bloom.500.5.4", url
    capture(page,"share")
    with page.expect_download(timeout=20000) as saved:
        tap(page,"#saveRemix")
    assert saved.value.suggested_filename == "Saucer Siege - Remix.html"
    first = out / "custom.html"
    saved.value.save_as(first)
    tap(page,"#actions button:first-child")
    expect_setup(page,500,5,4)
    tap(page,"#cannon")
    tap(page,"#pad1")
    page.reload()
    expect_setup(page,410,5,4)
    expect(page.locator("#pad1")).to_have_accessible_name("Cannon, level 1 site 2")
    tap(page,"#pause")
    tap(page,'#actions button:has-text("Back to campaign")')
    expect(page.locator("#mapName")).to_have_text("Vega Rift")
    expect(page.locator("#gold")).to_have_text("90")
    expect(page.locator("#pad0")).to_have_accessible_name("Pulse, level 1 site 1")
    capture(page,"campaign-intact")
    # A friend's browser has no towers from the creator's profile.
    with page.context.browser.new_context(viewport=dict(width=390,height=844),has_touch=True) as fresh:
        friend = fresh.new_page()
        configure_timeouts(friend)
        friend.on("pageerror", lambda e: errors.append(str(e)))
        friend.goto(url if args.live else local_files(friend) + "#" + urlsplit(url).fragment)
        expect_setup(friend,500,5,4)
        expect(friend.locator("#pad1")).to_have_accessible_name("Empty site 2")
        capture(friend,"friend")
    requests = disconnect(page)
    page.goto(first.as_uri())
    expect_setup(page,500,5,4)
    tap(page,"#campaign")
    expect(page.locator(".siege-mode")).to_have_text("Standard")
    blitz_and_back(page)
    page.goto(first.as_uri())
    expect_setup(page,500,5,4)
    tap(page,"#cannon")
    tap(page,"#pad0")
    tap(page,"#remix")
    tap(page,"#presets button:nth-child(3)")
    with page.expect_download(timeout=10000) as second:
        tap(page,"#saveRemix")
    other = out / "second-generation.html"
    second.value.save_as(other)
    page.goto(other.as_uri())
    expect_setup(page,350,1,8)
    expect(page.locator("#pad0")).to_have_accessible_name("Empty site 1")
    tap(page,"#remix")
    tap(page,'#presets button:has-text("Mayhem")')
    tap(page,"#actions button:first-child")
    expect_setup(page,225,10,3)
    tap(page,"#cannon")
    tap(page,"#pad0")
    tap(page,"#speed")
    tap(page,"#speed")
    tap(page,"#start")
    expect(page.locator("#wave")).to_have_text("2/30",timeout=20000)
    capture(page,"offline-remix")
    log("remixes",url=url,web_requests=requests,bytes=[f.stat().st_size for f in (first,other)])
    assert not requests,requests


def expect_setup(page: Page, credits: int, lives: int, kills: int) -> None:
    expect(page.locator("#mapName")).to_have_text("Spore Hollow")
    expect(page.locator("#gold")).to_have_text(str(credits))
    expect(page.locator("#lives")).to_have_text(str(lives))
    expect(page.locator("#charge")).to_have_text(f"0/{kills}")
    expect(page.locator("#wave")).to_have_text("1/30")


def link_preview(page: Page, filename: str, label: str) -> None:
    """Check both the social card metadata and the image a messenger would fetch."""
    expect(page.locator('meta[property="og:image"]')).to_have_attribute("content", LIVE+filename)
    expect(page.locator('meta[property="og:image:alt"]')).to_have_attribute("content", re.compile(label))
    size = page.evaluate("""async file => {
        const cover = new Image()
        cover.src = file
        await cover.decode()
        return [cover.naturalWidth, cover.naturalHeight]
    }""", filename)
    assert size == [1200,630], (filename, size)
    log("link-preview", asset=filename, size=size)


def team(page: Page) -> None:
    """Follow an invitation through the Cannon lab and into a real online and offline Swarm."""
    link_preview(page, "preview.png", "Saucer Siege")
    tap(page, "#invite")
    expect(page.locator("#modalTitle")).to_have_text("Invite a friend")
    invite = page.locator("#inviteText")
    assert invite.input_value().endswith(LIVE + TOWERS)
    assert "build.html" not in invite.input_value()
    expect(page.locator('#actions a[href^="mailto:"]')).not_to_have_attribute("href", re.compile(".*build.html"))
    tap(page, "#inviteChoices button:last-child")
    assert invite.input_value().splitlines()[1] == LIVE + TOWERS
    assert "Configure" in invite.input_value()
    assert invite.input_value().endswith(LIVE + "build.html")
    expect(page.locator('#actions a[href^="mailto:"]')).to_have_attribute("href", re.compile(r"^mailto:\?subject=.*build.html"))
    # Letter spacing stands in for the wider system fonts of other machines, which wrap onto more lines.
    for spacing in ("normal", ".08em"):
        invite.evaluate("(el, spacing) => { el.style.letterSpacing = spacing }", spacing)
        for width,height in [(1366,768),(600,780),(390,844),(320,568),(568,320)]:
            page.set_viewport_size(dict(width=width,height=height))
            page.wait_for_timeout(100)
            capture(page,f"invite-{width}" + ("" if spacing == "normal" else "-wide"))
            assert page.locator("#modal").evaluate("el => el.scrollWidth <= el.clientWidth")
            assert invite.evaluate("el => el.scrollHeight <= el.clientHeight + 1"), (width, spacing)
    tap(page,"#inviteChoices button:first-child")
    assert invite.input_value().endswith(LIVE + TOWERS)
    tap(page,"#close")
    tap(page,"#remix")
    tap(page,'#presets button:has-text("Big bang")')
    expect(page.locator("#labMessage")).to_contain_text("Cannon blast radius")
    tap(page,"#shareSetup")
    preset = page.locator("#shareUrl").input_value()
    tap(page,"#close")
    url = LIVE+"build.html" if args.live else page.url.split("?")[0].replace("index.html","build.html")
    page.goto(url)
    page.evaluate("document.fonts.ready")
    expect(page.locator(".tag")).to_have_text("Cannon Lab")
    link_preview(page, "lab-preview.png", "Cannon Lab")
    expect(page.get_by_role("link", name="Play full game")).to_have_attribute("href", "index.html" + TOWERS)
    expect(page.get_by_role("link", name="the public game")).to_have_attribute("href", LIVE + TOWERS)
    expect(page.locator("#score")).to_have_text("5 / 12 in range")
    for width,height in ((1366,768),(568,320),(320,568),(390,844)):
        page.set_viewport_size(dict(width=width,height=height))
        expect(page.locator(".fullGame")).to_be_in_viewport(ratio=.99)
        page.screenshot(path=out / f"together-{width}.png", full_page=True)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        if height >= 568:
            expect(page.locator("#fire")).to_be_in_viewport(ratio=.99)
    tap(page, "#preset")
    assert preset == LIVE + "#" + urlsplit(page.locator("#play").get_attribute("href")).fragment
    radius = "241" if page.locator("#radius").input_value() == "240" else "240"
    tap(page, "#standard")
    tap(page, "#fire")
    expect(page.locator("#score")).to_have_text("5 down · 7 left")
    page.locator("#radius").fill(radius)
    expect(page.locator("#score")).to_have_text("12 / 12 in range")
    expect(page.locator("#labLink")).to_have_value(LIVE + "build.html#splash=" + radius)
    tap(page, "#fire")
    expect(page.locator("#score")).to_have_text("12 / 12 · Perfect!")
    page.screenshot(path=out/"perfect.png")
    prompt = page.locator("#firstPrompt")
    expect(page.locator("#project")).to_have_value("cannon")
    copy = page.locator("#copyPrompt")
    expect(copy).to_be_enabled()
    request = prompt.input_value()
    assert f"to {radius}" in request and "presets.js" in request
    assert "Do not commit or push" in request and "Only if I reply “publish”" in request
    assert "noreply" in request and "push to main" in request
    page.locator("#project").select_option("trail")
    assert "comet trails" in prompt.input_value()
    page.locator("#project").select_option("idea")
    expect(copy).to_be_disabled()
    page.locator("#idea").fill("   ")
    expect(copy).to_be_disabled()
    page.locator("#idea").fill("Draw a friendly moon when I win.")
    expect(copy).to_be_enabled()
    assert "friendly moon" in prompt.input_value() and "comet trails" not in prompt.input_value()
    tap(page, "#usingAgent summary")
    expect(prompt).to_be_visible()
    page.screenshot(path=out/"own-idea.png", full_page=True)
    tap(page, "#usingAgent summary")
    tap(page,"#preset")
    page.locator("#project").select_option("cannon")
    expect(copy).to_be_disabled()
    tap(page,"#web")
    expect(page.locator("#webSteps")).to_be_hidden()
    page.locator("#radius").fill(radius)
    expect(page.locator("#webSteps")).to_be_visible()
    tap(page,"#agent")
    assert f"to {radius}" in prompt.input_value() and "friendly moon" not in prompt.input_value()
    tap(page,"#web")
    expect(page.locator("#editValue")).to_have_text(radius)
    expect(page.locator("#usingWeb a")).to_have_attribute("href","https://github.com/briedle-labs/saucer-siege/edit/main/presets.js")
    page.screenshot(path=out/"web-editor.png")
    page.goto("about:blank")
    page.goto(url + "#splash=" + radius)
    expect(page.locator("#radius")).to_have_value(radius)
    assert f"to {radius}" in prompt.input_value()
    tap(page, "#play")
    doctor(page,500)
    expect(page.locator("#tip")).to_contain_text(f"{radius} px")
    tap(page,"#invite")
    assert invite.input_value().endswith(LIVE + "#remix=vega.500.20.12." + radius)
    tap(page,"#close")
    with page.expect_download(timeout=20000) as offline_copy:
        tap(page,"#download")
    file = out/"big-bang.html"
    offline_copy.value.save_as(file)
    for mode in ("web","file"):
        if mode == "file":
            requests = disconnect(page)
            page.goto(file.as_uri())
            doctor(page,500)
        tap(page,"#cannon")
        tap(page,"#pad4")
        expect(page.locator("#gold")).to_have_text("410")
        tap(page,"#speed")
        tap(page,"#speed")
        tap(page,"#swarm")
        expect(page.locator("#wave")).to_have_text("2/30",timeout=20000)
        expect(page.locator("#tip")).to_contain_text("×12")
        capture(page,f"blast-{mode}")
    assert not requests,requests
    log("shared-edit", preset=preset, radius=int(radius), requests=requests)


def ready_blitz(page: Page, link: str) -> None:
    log("play-challenge",url=link)
    page.goto(link)
    page.reload()
    expect(page.locator("#modal")).to_contain_text("Beat 4000")
    press(page,"2")
    expect(page.locator("#swarmText")).to_have_text("Voltage")
    expect(page.locator("#gold")).to_have_text("540")
    for pad in (0,2,5):
        tap(page,"#dart")
        tap(page,f"#pad{pad}")
        tap(page,f"#pad{pad}")
        tap(page,"#buyLevel")
        tap(page,"#buyLevel")
        tap(page,"#cancel")
    expect(page.locator("#gold")).to_have_text("0")
    expect(page.locator("#startText")).to_have_text("Start Blitz")


def performance(page: Page) -> None:
    """Measure one fixed Blitz through the controls without changing its clock."""
    base = page.url.split("#")[0]
    for w,h in [(390,844),(1366,768),(1852,1708)]:
        page.set_viewport_size(dict(width=w,height=h))
        ready_blitz(page, base + "#blitz=120000.4000")
        tap(page,"#sound")
        tap(page,"#speed")
        tap(page,"#speed")
        tap(page,"#start")
        expect(page.locator("#swarmText")).to_have_text("Chain ×5",timeout=10000)
        measure_combat(page, "blitz")
        capture(page,f"combat-{w}")
        expect(page.locator("#modalTitle")).to_have_text("Target beaten!",timeout=45000)
        expect(page.locator("#wave")).to_have_text("5910")
        capture(page,f"scored-{w}")


def measure_combat(page: Page, scenario: str) -> None:
    """Sample five seconds of real play without screenshots or input."""
    profiler = None
    if args.engine != "webkit":
        profiler = page.context.new_cdp_session(page)
        profiler.send("Performance.enable")
        start = browser_metrics(profiler)
    sample = page.evaluate("""() => new Promise(resolve => {
        const intervals = []
        let changes = 0, start, last
        const observer = new MutationObserver(batch => changes += batch.length)
        observer.observe(document.querySelector("main"), {
            attributes:true, childList:true, characterData:true, subtree:true
        })
        function measure(now) {
            if (start == null) start = now
            else intervals.push(now - last)
            last = now
            if (now - start < 5000) return requestAnimationFrame(measure)
            observer.disconnect()
            intervals.sort((a,b) => a-b)
            const scene = document.querySelector("#scene")
            resolve({frames:intervals.length, ms:Math.round(now-start), changes,
                pixels:scene.width*scene.height, dpr:devicePixelRatio,
                p95_ms:+intervals[Math.floor(intervals.length*.95)].toFixed(1),
                longest_ms:+intervals.at(-1).toFixed(1)})
        }
        requestAnimationFrame(measure)
    })""")
    if profiler:
        end = browser_metrics(profiler)
        sample["script_ms"] = round(1000*(end["ScriptDuration"] - start["ScriptDuration"]))
        sample["layouts"] = int(end["LayoutCount"] - start["LayoutCount"])
        profiler.detach()
    assert sample["frames"] > 0 and sample["changes"] > 0
    size = page.viewport_size
    log("combat-frames", scenario=scenario, **size, **sample)
    print(scenario, size, sample, flush=True)


def browser_metrics(session) -> dict[str, float]:
    return {m["name"]:m["value"] for m in session.send("Performance.getMetrics")["metrics"]}


def blitz_and_back(page: Page) -> None:
    """Blitz opened from the hero campaign returns to it, by its own button and by the browser's."""
    for leave in ("button", "browser"):
        tap(page, ".siege-more")
        tap(page, '.siege-menu button:has-text("More to play")')
        tap(page, '.siege-menu a:has-text("Blitz")')
        expect(page.locator("#modalTitle")).to_have_text("Pick a Blitz kit")
        if leave == "browser":
            page.go_back()
        else:
            tap(page, "#research button:first-child")
            tap(page, "#pause")
            tap(page, '#actions button:has-text("Back to campaign")')
        expect(page.locator(".siege-mode")).to_be_visible()
        log("blitz-return", by=leave, url=page.url)


def blitz(page: Page) -> None:
    """Pick a kit, switch courses, beat a target, offer a rematch and protect campaign saves."""
    page.set_viewport_size(dict(width=390,height=844))
    tap(page,"#dart")
    tap(page,"#pad1")
    expect(page.locator("#blitz")).to_be_visible(timeout=1500)
    tap(page,"#blitz")
    expect(page.locator("#modalTitle")).to_have_text("Daily Blitz")
    expect(page.locator("#research button")).to_have_count(3)
    for w,h in [(390,844),(320,568),(568,320),(844,390),(1366,768)]:
        page.set_viewport_size(dict(width=w,height=h))
        capture(page,f"brief-{w}")
        for button in page.locator("#research button, #actions button").all():
            expect(button).to_be_in_viewport(ratio=.99, timeout=1500)
    tap(page,"#actions button:first-child")
    expect(page.locator("#modalTitle")).to_have_text(re.compile(r"Blitz [0-9]{6}"))
    tap(page,"[data-kit=orbit]")
    expect(page.locator("#charge")).to_have_text("0/8")
    tap(page,"#invite")
    assert re.fullmatch(re.escape(LIVE) + "#blitz=[0-9]{6}",page.locator("#shareUrl").input_value())
    tap(page,"#actions button")
    tap(page,"#swarm")
    tap(page,"button[data-kit=frost]")
    expect(page.locator("#swarmText")).to_have_text("Glacier")
    expect(page.locator("#charge")).to_have_text("0/12")
    tap(page,"#pause")
    tap(page,"#actions button:last-child")
    expect(page.locator("#gold")).to_have_text("90")
    expect(page.locator("#pad1")).to_have_accessible_name("Pulse, level 1 site 2")
    page.set_viewport_size(dict(width=844,height=390))
    link = page.url.split("#")[0] + "#blitz=120000.4000"
    ready_blitz(page,link)
    capture(page,"ready-blitz")
    tap(page,"#speed")
    tap(page,"#speed")
    tap(page,"#start")
    expect(page.locator("#swarmText")).to_have_text("Chain ×5",timeout=7000)
    expect(page.locator("#waveLabel")).to_have_text("Score")
    expect(page.locator("#wave")).not_to_have_text("0")
    capture(page,"chain")
    tap(page,"#pause")
    expect(page.locator("#content")).to_contain_text("Voltage")
    capture(page,"paused-blitz")
    press(page,"Space")
    expect(page.locator("#modalTitle")).to_have_text("Target beaten!",timeout=45000)
    score = int(page.locator("#wave").inner_text())
    assert score > 4000
    expect(page.locator(".blitzScore")).to_contain_text(str(score))
    capture(page,"target-beaten")
    tap(page,"#actions button:nth-child(2)")
    expect(page.locator("#shareUrl")).to_have_value(f"{LIVE}#blitz=120000.{score}")
    capture(page,"score-link")
    tap(page,"#actions button:first-child")
    expect(page.locator("#gold")).to_have_text("540")
    expect(page.locator("#wave")).to_have_text("0")
    expect(page.locator("#pad2")).to_have_accessible_name("Empty site 3")
    tap(page,"#pause")
    tap(page,"#actions button:last-child")
    expect(page.locator("#gold")).to_have_text("90")
    expect(page.locator("#pad1")).to_have_accessible_name("Pulse, level 1 site 2")
    expect(page.locator("#wave")).to_have_text("1/30")
    capture(page,"return-to-campaign")
    page.goto(page.url.split("?")[0])
    expect(page.locator(".siege-mode")).to_be_visible()
    blitz_and_back(page)
    capture(page,"return-to-hero")


def battle(page: Page) -> None:
    page.evaluate("""() => {
        window.audioStarts = 0
        if (window.AudioContext) {
            window.AudioContext = new Proxy(window.AudioContext, {
                construct(target,args) {
                    window.audioStarts++
                    return Reflect.construct(target,args)
                }
            })
        }
    }""")
    tap(page, "#sound")
    expect(page.locator("#sound")).to_have_accessible_name("Enable sound")
    assert page.evaluate("audioStarts") == 0, "Muting on first tap should leave the audio device asleep"
    tap(page, "#help")
    expect(page.get_by_role("dialog")).to_contain_text("orbital")
    tap(page, "#close")
    assert page.evaluate("audioStarts") == 0
    tap(page, "#sound")
    expect(page.locator("#sound")).to_have_accessible_name("Mute sound")
    assert page.evaluate("!window.AudioContext || audioStarts === 1")
    for key in ("Space", "#pause"):
        tap(page, "#cannon")
        tap(page, "#pad0")
        press(page, "Space")
        expect(page.locator("#start")).to_be_disabled()
        if key == "Space":
            press(page, key)
        else:
            tap(page, key)
        expect(page.get_by_role("dialog")).to_contain_text("Game paused")
        frozen = page.locator("#scene").screenshot()
        page.wait_for_timeout(400)
        assert frozen == page.locator("#scene").screenshot(), "The map moved while paused"
        capture(page, "pause-" + key.strip("#"))
        if key == "Space":
            press(page, "Space")
        else:
            tap(page, "#actions button:first-child")
        tap(page, "#speed")
        tap(page, "#speed")
        expect(page.locator("#speed")).to_have_text("3×")
        expect(page.locator("#wave")).to_have_text("2/30", timeout=20000)
        expect(page.locator("#charge")).to_have_text("Ready")
        tap(page, "#speed")
        tap(page, "#pad0")
        tap(page, "#upgrade button:has-text('Sell')")
        tap(page, "#dart")
        tap(page, "#pad8")
        tap(page, "#start")
        # The lead ship needs to clear the portal. Aim after a second scout arrives.
        expect(page.locator("#charge")).to_have_text(re.compile(r"×[23]"))
        if key == "Space":
            press(page, "q")
        else:
            tap(page, "#strike")
        expect(page.locator("#charge")).to_have_text("0/12")
        expect(page.locator("#toast")).to_contain_text("Direct hit")
        capture(page, "strike-" + key.strip("#"))
        tap(page, "#pause")
        tap(page, "#actions button:last-child")
        doctor(page)


def swarm(page: Page) -> None:
    page.set_viewport_size(dict(width=1024, height=900))
    for mode, high, credits in [("regular", 3, 108), ("swarm", 5, 128), ("s", 5, 128)]:
        tap(page, "#cannon")
        tap(page, "#pad2")
        expect(page.locator("#hint")).to_contain_text("5 in one shot")
        if mode == "s":
            press(page, "s")
        else:
            tap(page, "#start" if mode == "regular" else "#swarm")
        expect(page.locator("#swarm")).to_be_disabled()
        if mode == "regular":
            tap(page, "#fleet")
            expect(page.locator("#modalTitle")).to_have_text("Wave 1 · Remaining")
            expect(page.locator(".scoutRow b")).to_have_text("Scout × 12", timeout=1500)
            tap(page, "#actions button")
        expect(page.locator("#swarmText")).to_have_text(f"Best ×{high}", timeout=12000)
        expect(page.locator("#fleet span")).to_have_text(str(12-high), timeout=1500)
        capture(page, f"{mode}-combo")
        expect(page.locator("#wave")).to_have_text("2/30", timeout=18000)
        expect(page.locator("#hint")).to_contain_text(f"Best shot ×{high} · Perfect shields")
        expect(page.locator("#gold")).to_have_text(str(credits))
        expect(page.locator("#lives")).to_have_text("20")
        expect(page.locator("#fleet span")).to_have_count(2)
        capture(page, f"{mode}-result")
        tap(page, "#pause")
        tap(page, "#actions button:last-child")
        doctor(page)


def targeting(page: Page) -> None:
    """Fire on a chosen part of the fleet, keeping the charge on a miss."""
    page.set_viewport_size(dict(width=390, height=844))
    tap(page, "#cannon")
    tap(page, "#pad2")
    tap(page, "#speed")
    tap(page, "#speed")
    tap(page, "#swarm")
    expect(page.locator("#wave")).to_have_text("2/30", timeout=20000)
    tap(page, "#speed")
    tap(page, "#pad2")
    tap(page, "#upgrade button:has-text('Sell')")
    tap(page, "#dart")
    tap(page, "#pad8")
    tap(page, "#start")
    expect(page.locator("#charge")).to_have_text(re.compile(r"×[23]"))
    button = page.locator("#strike").bounding_box()
    board = page.locator("#board").bounding_box()
    for x, y, hit in [(800, 505, False), (100, 135, True)]:
        page.mouse.move(button["x"] + button["width"]/2, button["y"] + button["height"]/2)
        page.mouse.down()
        page.mouse.move(board["x"] + x * board["width"]/900, board["y"] + y * board["height"]/576, steps=5)
        if hit:
            expect(page.locator("#targetCount")).to_have_text(re.compile(r"Release to hit [2-9] ships"))
            capture(page, "aim")
        else:
            expect(page.locator("#targetCount")).to_have_text("Aim at a group")
        page.mouse.up()
        if not hit:
            expect(page.locator("#toast")).to_contain_text("Charge saved")
            expect(page.locator("#strike")).to_be_enabled()
    expect(page.locator("#charge")).to_have_text("0/12")
    expect(page.locator("#toast")).to_contain_text("Direct hit")
    capture(page, "hit")


def research(page: Page) -> None:
    tap(page, "#cannon")
    tap(page, "#pad2")
    tap(page, "#dart")
    tap(page, "#pad0")
    tap(page, "#speed")
    tap(page, "#speed")
    for wave in range(1, 4):
        tap(page, "#start")
        expect(page.locator("#wave")).to_have_text(f"{wave+1}/30", timeout=30000)
    expect(page.locator("#research button")).to_have_count(3)
    for w, h in [(1366, 768), (568, 320), (844, 390), (320, 568), (390, 844)]:
        page.set_viewport_size(dict(width=w, height=h))
        capture(page, f"tech-{w}x{h}")
        for card in page.locator("#research button").all():
            expect(card).to_be_in_viewport(ratio=.99, timeout=1500)
        expect(page.locator("#actions button")).to_be_in_viewport(ratio=.99, timeout=1500)
    gold = page.locator("#gold").inner_text()
    tap(page, "#actions button")
    tap(page, "#tech")
    press(page, "3")
    expect(page.locator("#tech")).to_be_hidden()
    log("reload-after-research")
    page.reload()
    expect(page.locator("#wave")).to_have_text("4/30")
    expect(page.locator("#tech")).to_be_hidden()
    expect(page.locator("#gold")).to_have_text(gold)
    tap(page, "#pause")
    expect(page.locator("#content")).to_contain_text("Power cells")
    capture(page, "loadout")
    tap(page, "#actions button:first-child")
    tap(page, "#start")
    expect(page.locator("#strike")).to_be_enabled()
    expect(page.locator("#charge")).to_have_text(re.compile("×[1-9]"))
    press(page, "q")
    expect(page.locator("#charge")).to_have_text(re.compile(r"[0-7]/8"))
    capture(page, "battery")


def guide(page: Page) -> None:
    """Find all maps up front, then complete the first build without an overlay."""
    expect(page.locator("header #map")).to_be_visible(timeout=1500)
    expect(page.locator("#quickMaps button")).to_have_count(3)
    scout(page,1)
    for w,h in [(1366,768),(390,844),(320,568),(568,320),(768,1024),(1852,1708)]:
        page.set_viewport_size(dict(width=w,height=h))
        for key in ("#map","#quickMaps [data-map=vega]","#quickMaps [data-map=bloom]","#quickMaps [data-map=ember]"):
            expect(page.locator(key)).to_be_in_viewport(ratio=.99)
        capture(page,f"intro-{w}")
    page.set_viewport_size(dict(width=390,height=844))
    for key,name in (("bloom","Spore Hollow"),("ember","Ember Divide"),("vega","Vega Rift")):
        tap(page,f"#quickMaps [data-map={key}]")
        expect(page.locator("#mapName")).to_have_text(name)
        expect(page.locator("#board")).to_have_accessible_name(name + " battlefield")
        expect(page.locator("#quickMaps [aria-current=true]")).to_have_text(name)
        expect(page.locator("#modal")).to_be_hidden()
        capture(page,"preview-"+key)
    tap(page,"#help")
    expect(page.locator("#content")).to_contain_text("Maps")
    capture(page,"guide")
    tap(page,"#close")
    expect(page.locator("#shopTitle")).to_have_text("Pick a tower")
    tap(page,"#cannon")
    expect(page.locator("#quickMaps")).to_be_hidden()
    expect(page.locator("#shopTitle")).to_have_text("Tap a +")
    capture(page,"place")
    tap(page,"#pad2")
    expect(page.locator("#hint")).to_contain_text("Start wave")
    capture(page,"launch")
    tap(page,"#map")
    tap(page,".sectorCard[data-sector=ember]")
    tap(page,"#actions button:last-child")
    expect(page.locator("#pad2")).to_have_accessible_name("Cannon, level 1 site 3")
    tap(page,"#speed")
    tap(page,"#speed")
    tap(page,"#start")
    expect(page.locator("#wave")).to_have_text("2/30",timeout=20000)
    expect(page.locator("#quickMaps")).to_be_hidden()
    expect(page.locator("#map")).to_be_visible()
    capture(page,"first-clear")


def sectors(page: Page) -> None:
    """Inspect all maps, cancel a switch in battle, then take a new route."""
    press(page, "m")
    expect(page.locator(".sectorCard")).to_have_count(3)
    for w, h in [(1366,768), (320,568), (568,320), (390,844)]:
        page.set_viewport_size(dict(width=w, height=h))
        capture(page, f"atlas-{w}")
        for card in page.locator(".sectorCard").all():
            expect(card).to_be_in_viewport(ratio=.99)
    tap(page, "[data-sector=bloom].sectorCard")
    expect(page.locator("#board")).to_have_accessible_name("Spore Hollow battlefield")
    doctor(page)
    capture(page, "bloom")
    tap(page, "#cannon")
    tap(page, "#pad0")
    tap(page, "#start")
    tap(page, "#map")
    tap(page, "[data-sector=ember].sectorCard")
    tap(page, "#actions button:last-child")
    expect(page.locator("#mapName")).to_have_text("Spore Hollow")
    expect(page.locator("#start")).to_be_disabled()
    expect(page.locator("#pad0")).to_have_accessible_name("Cannon, level 1 site 1")
    tap(page, "#map")
    tap(page, "[data-sector=ember].sectorCard")
    tap(page, "#actions button:first-child")
    expect(page.locator("#mapName")).to_have_text("Ember Divide")
    doctor(page)
    expect(page.locator("#incoming span")).to_have_count(2)
    expect(page.locator("#fleet span")).to_have_text("14")
    page.set_viewport_size(dict(width=844, height=390))
    capture(page, "ember")
    tap(page, "#dart")
    tap(page, "#pad0")
    tap(page, "#dart")
    tap(page, "#pad5")
    tap(page, "#start")
    expect(page.locator("#startText")).to_have_text("13 left", timeout=10000)
    capture(page, "twin-portals")
    tap(page, "#pause")
    expect(page.locator(".goals")).to_contain_text("orbital strikes")
    tap(page, "#actions button:last-child")
    expect(page.locator("#mapName")).to_have_text("Ember Divide")
    doctor(page)
    page.reload()
    expect(page.locator("#mapName")).to_have_text("Ember Divide")
    tap(page,"#map")
    expect(page.locator(".sectorCard[data-sector=bloom]")).to_contain_text("Resume wave 1")
    capture(page,"restore-map")
    tap(page,".sectorCard[data-sector=bloom]")
    expect(page.locator("#start")).to_be_enabled()
    expect(page.locator("#gold")).to_have_text("60")
    expect(page.locator("#pad0")).to_have_accessible_name("Cannon, level 1 site 1")
    tap(page,"#speed")
    tap(page,"#speed")
    tap(page,"#start")
    expect(page.locator("#wave")).to_have_text("2/30",timeout=24000)
    balance = page.locator("#gold").inner_text()
    tap(page,"#map")
    tap(page,".sectorCard[data-sector=vega]")
    tap(page,"#actions button:first-child")
    doctor(page)
    tap(page,"#dart")
    tap(page,"#pad2")
    page.reload()
    expect(page.locator("#gold")).to_have_text("90")
    tap(page,"#map")
    tap(page,".sectorCard[data-sector=bloom]")
    expect(page.locator("#actions button:first-child")).to_have_text("Resume wave 2")
    tap(page,"#actions button:first-child")
    expect(page.locator("#gold")).to_have_text(balance)
    expect(page.locator("#wave")).to_have_text("2/30")
    expect(page.locator("#pad0")).to_have_accessible_name("Cannon, level 1 site 1")
    capture(page,"resume-map")


def checkpoint(page: Page) -> None:
    """Undo ready purchases and reload both during and between waves."""
    page.set_viewport_size(dict(width=320,height=568))
    tap(page, "#map")
    tap(page, ".sectorCard[data-sector=bloom]")
    tap(page, "#dart")
    tap(page, "#pad1")
    tap(page, "#pad1")
    tap(page, "#buyLevel")
    tap(page, "#upgrade button:has-text('Sell')")
    expect(page.locator("#gold")).to_have_text("120")
    expect(page.locator("#undo")).to_be_in_viewport(ratio=.99, timeout=1500)
    capture(page, "can-undo")
    tap(page, "#undo")
    expect(page.locator("#pad1")).to_have_accessible_name("Pulse, level 2 site 2")
    expect(page.locator("#gold")).to_have_text("30")
    press(page, "z")
    expect(page.locator("#pad1")).to_have_accessible_name("Pulse, level 1 site 2")
    expect(page.locator("#gold")).to_have_text("90")
    tap(page, "#undo")
    expect(page.locator("#undo")).to_be_hidden()
    doctor(page)
    tap(page, "#cannon")
    tap(page, "#pad0")
    tap(page, "#dart")
    tap(page, "#pad1")
    tap(page, "#pad1")
    tap(page, "#aim_last")
    tap(page, "#start")
    expect(page.locator("#undo")).to_be_hidden()
    tap(page, "#pad1")
    tap(page, "#aim_weakest")
    expect(page.locator("#aim_weakest")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#gold")).not_to_have_text("0")
    press(page, "z")
    expect(page.locator("#pad1")).to_have_accessible_name("Pulse, level 1 site 2")
    log("reload-during-wave")
    page.reload()
    expect(page.locator("#mapName")).to_have_text("Spore Hollow")
    expect(page.locator("#gold")).to_have_text("0")
    expect(page.locator("#pad0")).to_have_accessible_name("Cannon, level 1 site 1")
    expect(page.locator("#pad1")).to_have_accessible_name("Pulse, level 1 site 2")
    expect(page.locator("#wave")).to_have_text("1/30")
    expect(page.locator("#start")).to_be_enabled()
    capture(page, "restored-plan")
    tap(page, "#pad1")
    expect(page.locator("#aim_last")).to_have_attribute("aria-pressed", "true")
    tap(page, "#aim_first")
    tap(page, "#speed")
    tap(page, "#speed")
    tap(page, "#start")
    expect(page.locator("#wave")).to_have_text("2/30", timeout=20000)
    page.set_viewport_size(dict(width=568,height=320))
    log("reload-after-wave")
    page.reload()
    expect(page.locator("#gold")).to_have_text("48")
    expect(page.locator("#wave")).to_have_text("2/30")
    expect(page.locator("#charge")).to_have_text("Ready")
    tap(page, "#pause")
    expect(page.locator("#content")).to_contain_text("Saved on this device")
    capture(page, "saved")
    tap(page, "#actions button:first-child")
    page.set_viewport_size(dict(width=320,height=568))
    tap(page, "#speed")
    tap(page, "#speed")
    for wave in [2,3]:
        tap(page, "#start")
        expect(page.locator("#wave")).to_have_text(f"{wave+1}/30", timeout=30000)
    tap(page, "#actions button")
    expect(page.locator("#tech")).to_be_in_viewport(ratio=.99)
    tap(page, "#pad2")
    expect(page.locator("#shopTitle")).to_have_text("Build here")
    capture(page, "deferred")
    tap(page, "#pause")
    tap(page, "#actions button:last-child")
    page.reload()
    doctor(page)
    expect(page.locator("#mapName")).to_have_text("Spore Hollow")


def endurance(page: Page) -> None:
    tap(page, "#speed")
    tap(page, "#speed")
    tap(page, "#dart")
    tap(page, "#pad1")
    for wave in range(1, 4):
        starting_hud = page.locator(".hud").inner_text()
        tap(page, "#start")
        expect(page.locator("#start:enabled, dialog[open]").first).to_be_visible(timeout=45000)
        if page.locator("#modal").is_visible():
            break
    expect(page.locator("#modalTitle")).to_have_text("Base overrun")
    capture(page, "loss")
    expect(page.locator("#actions button:first-child")).to_have_text(f"Retry wave {wave}")
    tap(page, "#actions button:first-child")
    expect(page.locator(".hud")).to_have_text(starting_hud, use_inner_text=True)
    expect(page.locator("#start")).to_be_enabled()
    expect(page.locator("#pad1")).to_have_accessible_name("Pulse, level 1 site 2")
    capture(page, "retry")
    tap(page, "#pause")
    tap(page, "#actions button:last-child")
    doctor(page)
    # Spend the visible balance on the next build or upgrade in order.
    team = [(0,"dart"), (2,"cannon"), (5,"frost"), (8,"storm"),
            (1,"dart"), (6,"cannon"), (4,"frost")]
    defend(page, team)
    remaining = page.locator("#lives").inner_text()
    tap(page, "#actions button:last-child")
    expect(page.locator("#wave")).to_have_text("31/∞")
    expect(page.locator("#lives")).to_have_text(remaining)
    tap(page, "#start")
    expect(page.locator("#start")).to_be_disabled()
    expect(page.locator("#wave")).to_have_text("32/∞", timeout=45000)
    capture(page, "endless")
    earned = page.locator(".hud").inner_text()
    page.reload()
    expect(page.locator(".hud")).to_have_text(earned, use_inner_text=True)
    tap(page, "#map")
    card = page.locator(".sectorCard[data-sector=vega]")
    expect(card.locator(".stars .earned").first).to_be_visible()
    expect(card).to_contain_text("∞ 31")
    capture(page, "record")


def incoming_visible(page: Page) -> None:
    """The ships waiting at the portals must be drawn above the map, which is opaque."""
    page.wait_for_timeout(700)  # They fly in.
    covered = page.locator("#incoming").evaluate("""layer => {
        layer.style.pointerEvents = 'auto'
        const covers = [...layer.querySelectorAll('canvas')].map(ship => {
            const box = ship.getBoundingClientRect()
            const top = document.elementFromPoint(box.x + box.width/2, box.y + box.height/2)
            return top === ship ? null : top.id
        })
        layer.style.pointerEvents = ''
        return covers
    }""")
    log("incoming", covered=covered)
    assert covered and not any(covered), f"Incoming ships hidden behind {covered}"


def bloom(page: Page) -> None:
    tap(page, "#map")
    tap(page, ".sectorCard[data-sector=bloom]")
    tap(page, "#speed")
    tap(page, "#speed")
    defend(page, [(0,"cannon"), (1,"dart"), (5,"storm"), (7,"frost"),
                  (3,"cannon"), (6,"frost"), (8,"dart"), (9,"storm")])
    tap(page, "#actions button:first-child")
    expect(page.locator("#mapName")).to_have_text("Ember Divide")
    doctor(page)


def ember(page: Page) -> None:
    page.set_viewport_size(dict(width=844,height=390))
    tap(page, "#map")
    tap(page, ".sectorCard[data-sector=ember]")
    incoming_visible(page)
    tap(page, "#speed")
    tap(page, "#speed")
    defend(page, [(0,"dart"), (5,"dart"), (1,"cannon"), (2,"cannon"), (6,"frost"),
                  (7,"frost"), (8,"storm"), (9,"storm"), (3,"dart"), (4,"dart")])


GO = ".siege-actions .siege-go"
# The panel slides, so whether it is open is read from its attribute rather than from what shows yet.
OPEN_CLOSE = ".siege-panel:not([data-closed]) .siege-close"


def siege_site(pad: int) -> str:
    return f'.siege-pad[data-pad="{pad}"]'


def siege_card(name: str) -> str:
    return f'.siege-card:has(b:text-is("{name}"))'


def enlist(page: Page, ware: str = "infantry") -> None:
    """Build on the site the game suggests."""
    tap(page, ".siege-hire")
    tap(page, f".siege-panel .siege-wares [data-ware={ware}]")


def brief(page: Page) -> None:
    """Open the full briefing. A dock always shows it."""
    if page.locator(OPEN_CLOSE).count():
        tap(page, OPEN_CLOSE)
    row = page.locator(".siege-open")
    if row.is_visible():
        expect(row).to_have_attribute("aria-expanded", "false")
        tap(page, ".siege-open")
        expect(row).to_have_attribute("aria-expanded", "true")
    expect(page.locator(".siege-hero")).to_be_visible()


def put_away(page: Page) -> None:
    if page.locator(OPEN_CLOSE).count():
        tap(page, OPEN_CLOSE)
    if page.locator(".siege-open").is_visible():
        expect(page.locator(".siege-panel")).to_be_hidden()


def aim_weakest(page: Page) -> None:
    """Short panels have one button that steps through the choices."""
    choice = page.get_by_role("group", name="Target priority").get_by_role("button", name="Weakest")
    if choice.is_visible():
        choice.tap()
    else:
        for _ in range(3):
            if page.locator(".siege-cycle b").inner_text() == "Weakest":
                break
            tap(page, ".siege-cycle")
            page.wait_for_timeout(150)
    expect_weakest(page)


def expect_weakest(page: Page) -> None:
    if page.locator(".siege-cycle").is_visible():
        expect(page.locator(".siege-cycle b")).to_have_text("Weakest")
    else:
        expect(page.locator(".siege-aim [aria-pressed=true]")).to_have_text("Weakest")


def train(page: Page, pad: int, unit: str) -> bool:
    site = page.locator(siege_site(pad))
    if site.get_attribute("aria-pressed") != "true":
        put_away(page)
        tap(page, siege_site(pad))
    expect(site).to_have_attribute("aria-pressed", "true")
    # After the nuke a site can be empty until there are credits to rebuild it.
    card = page.locator(siege_card(unit))
    if not card.count() or card.get_attribute("aria-disabled"):
        return False
    tap(page, siege_card(unit))
    expect(site).to_have_accessible_name(re.compile(rf"^Site {pad+1}\. {unit}\b"))
    return True


def start_veteran(page: Page) -> None:
    expect(page.locator(".siege-mode")).to_have_text("Veteran")
    expect(page.locator(".siege-wave b")).to_have_text("Wave 1/30")
    expect(page.get_by_role("button", name=re.compile(r"^Site \d+\. Empty$"))).to_have_count(10)
    assert train(page, 0, "Infantry")
    tap(page, ".siege-close")


def arrival(page: Page) -> None:
    """Open the bare address, old links, a shared run and a downloaded copy as a friend would."""
    home = LIVE if args.live else local_files(page)
    mode = page.locator(".siege-mode")
    pulse = page.locator("#pad1")

    def opens(at: Page, address: str, campaign: str) -> None:
        log("open", address=address[:80], expect=campaign)
        at.goto(address)
        expect(at.locator("#board") if campaign == "towers" else at.locator(".siege-board")).to_be_visible()
        if campaign != "towers":
            expect(at.locator(".siege-mode")).to_have_text(campaign)

    tap(page, "#dart")
    tap(page, "#pad1")
    # Earlier versions remembered the tower game as the last one played. Its Pulse carries on in the campaign.
    page.evaluate("localStorage.setItem('xeno-watch:last:1', 'classic')")
    opens(page, home, "Standard")
    expect(page.locator(siege_site(1))).to_have_accessible_name(re.compile("Pulse level 1"))
    opens(page, home + TOWERS, "towers")
    expect(pulse).to_have_accessible_name("Pulse, level 1 site 2")
    opens(page, home + "#blitz=120000.4000", "towers")
    for reload in (False, True):
        if reload:
            page.reload()
        expect(page.locator("#modal")).to_contain_text("Beat 4000")
    page.goto(home + TOWERS)
    opens(page, home + "#remix=bloom.500.5.4", "towers")
    page.reload()
    expect_setup(page, 500, 5, 4)
    tap(page, "#pause")
    page.get_by_role("button", name="Back to campaign").tap()
    for reload in (False, True):
        if reload:
            page.reload()
        expect(page.locator(siege_site(1))).to_have_accessible_name(re.compile("Pulse level 1"))

    with page.context.browser.new_context(viewport=dict(width=390, height=664), has_touch=True) as fresh:
        friend = fresh.new_page()
        configure_timeouts(friend)
        friend.on("pageerror", lambda e: errors.append(str(e)))
        if not args.live:
            local_files(friend)
        opens(friend, home, "Standard")
        expect(friend.locator("dialog[open]")).to_have_count(0)
        capture(friend, "first-visit")
        opens(friend, home + "?campaign=veteran", "Veteran")
        opens(friend, home, "Standard")
        opens(friend, home + "?campaign=veteran", "Veteran")
        start_veteran(friend)
        opens(friend, home, "Veteran")
        for link, shown in (("#blitz=120000.4000", "Beat 4000"), ("#remix=bloom.500.5.4", None)):
            log("tap-link-in-open-tab", link=link)
            friend.evaluate("link => { location.hash = link }", link)
            expect(friend.locator("#board")).to_be_visible()
            if shown:
                expect(friend.locator("#modal")).to_contain_text(shown)
            else:
                expect_setup(friend, 500, 5, 4)
                tap(friend, "#dart")
            opens(friend, home, "Veteran")
        expect(friend.locator(siege_site(0))).to_have_accessible_name(re.compile("Infantry"))
        shared = friend.evaluate("SiegeShare.link('veteran', SiegeShare.current('veteran', localStorage))")
    query = shared.removeprefix(LIVE)
    assert query.startswith("?campaign=veteran#run=") and len(shared) < 300, shared

    untouched = page.evaluate("JSON.stringify(localStorage)")
    opens(page, home + query, "Veteran")
    dialog = page.locator(".siege-arrival")
    expect(dialog).to_contain_text("shared run")
    for w, h in [(390, 664), (390, 844), (844, 390), (568, 320), (1366, 768)]:
        page.set_viewport_size(dict(width=w, height=h))
        for control in dialog.locator("button, a").all():
            expect(control).to_be_in_viewport(ratio=.99)
        capture(page, f"shared-run-{w}x{h}")
    press(page, "Space")
    expect(dialog).to_have_count(0)
    expect(page.locator(GO)).to_have_attribute("data-step", "ready")
    expect(page.locator(siege_site(0))).to_have_accessible_name(re.compile("Infantry"))
    assert train(page, 5, "Infantry")
    tap(page, ".siege-close")
    tap(page, GO)
    assert page.evaluate("JSON.stringify(localStorage)") == untouched
    page.reload()
    expect(page.locator(siege_site(5))).to_have_accessible_name("Site 6. Empty")
    tap(page, '.siege-arrival a')
    expect(mode).to_have_text("Standard")
    opens(page, home + TOWERS, "towers")
    expect(pulse).to_have_accessible_name("Pulse, level 1 site 2")
    opens(page, home + "?campaign=standard#run=1AAAA", "Standard")
    expect(dialog).to_contain_text("older version")
    capture(page, "unreadable-run")
    tap(page, ".siege-arrival button")
    page.reload()
    expect(mode).to_have_text("Standard")
    expect(dialog).to_have_count(0)

    fills_screen(page)

    assets = page.evaluate("""async () => {
        const at = document.querySelector('link[rel=manifest]').href
        const { icons } = await (await fetch(at)).json()
        const files = [document.querySelector('link[rel=apple-touch-icon]').href, ...icons.map(i => new URL(i.src, at).href)]
        return Promise.all(files.map(async src => {
            const icon = new Image()
            icon.src = src
            await icon.decode()
            return icon.naturalWidth
        }))
    }""")
    assert assets == [180, 192, 512], assets

    opens(page, home + TOWERS, "towers")
    with page.expect_download(timeout=15000) as saved:
        tap(page, "#download")
    old_games(page, home)
    file = out / "plain.html"
    saved.value.save_as(file)
    with page.context.browser.new_context(viewport=dict(width=390, height=664), has_touch=True) as offline_friend:
        copy = offline_friend.new_page()
        configure_timeouts(copy)
        copy.on("pageerror", lambda e: errors.append(str(e)))
        requests = disconnect(copy)
        opens(copy, file.as_uri(), "Standard")
        capture(copy, "plain-download")
        tap(copy, ".siege-wave")
        tap(copy, ".siege-place[data-map=ember]")
        expect(copy.locator(".siege-where")).to_contain_text("Ember Divide")
        enlist(copy)
        assert not requests, requests


# Made by the game as it was before the three maps shared one campaign. They are what players still have on their phones.
SAVED_AT_WAVE_4 = '{"start":{"rank":2,"merit":35,"skills":["marksman"],"hero":[47.49999999999993,175],"salvage":0,"tech":[],"towers":[["gunner"],["science"],null,null,null,["infantry"],null,null,null,null],"wave":3,"gold":133,"lives":20,"pops":49,"charge":5,"strikes":3,"totalDamage":0,"waveDamage":0,"bestShot":1,"waveBest":0,"retries":0,"contracts":0,"spent":235,"nuked":false,"seed":113},"plan":[{"kind":"upgrade","pad":5,"id":"marksman"},{"kind":"build","pad":8}]}'
WON_TEN_WAVES = '{"start":{"rank":6,"merit":200,"skills":["marksman","point"],"hero":[53.8666666666667,175],"salvage":0,"tech":["split"],"towers":[["minigun"],["tesla"],["mortar"],["gunner"],null,["railgun"],["rocket"],null,["nest"],null],"wave":10,"gold":346,"lives":19,"pops":246,"charge":4,"strikes":23,"totalDamage":1,"waveDamage":0,"bestShot":3,"waveBest":2,"retries":0,"contracts":0,"spent":1545,"nuked":false,"seed":113},"plan":[]}'
WON_RECORD = '{"shields":19,"medals":["first","book"]}'
SENT_RUN = ("1ktcMpLTDOY0ElxqXTycHGg3Fw0HMAKBmLBiNxrKMmLcNfoZbRSmopuJKWGosspTpZuypGGcqRhnAWCVJw0HMqZ40Qyplg3BKn-V"
            "Ml64JU0XOAxath2QZSeBxVZiWIYjG0MEyTrBaXoGsHqOK7gA")
EARLIER_TOWERS = dict(sector="bloom", swarm=False, tech=[], towers=[["dart", 4, "rail"], ["cannon", 3], None, None, ["frost", 2],
                      None, None, None, None, None], gold=333, lives=15, wave=13, pops=200, charge=6, swarms=1, strikes=4, totalDamage=5,
                      waveDamage=0, bestShot=5, waveBest=2)


def keep(page: Page, address: str, saves: dict[str, str], towers: dict | None = None) -> None:
    """Leave a save as an earlier visit would have, then open an address."""
    log("saved-before", keys=[*saves], towers=bool(towers), address=address[-60:])
    page.evaluate("""([saves, planned]) => {
        localStorage.clear()
        for (const key in saves) localStorage.setItem('xeno-watch:' + key, saves[key])
        if (planned) localStorage.setItem('xeno-watch:run:1', JSON.stringify({ rules:RULES, planned, unspent:planned, others:{} }))
    }""", [saves, towers])
    page.goto(address)
    page.reload()


def old_games(page: Page, home: str) -> None:
    """Every kind of game someone may already have opens where it was left."""
    wave, where = page.locator(".siege-wave b"), page.locator(".siege-where")
    untouched = "() => localStorage.getItem('xeno-watch:run:1')"

    keep(page, home, {"last:1": "classic"}, EARLIER_TOWERS)
    expect(where).to_contain_text("Spore Hollow")
    expect(wave).to_have_text("Wave 14/30")
    expect(page.locator(".siege-shields b")).to_have_text("15")
    expect(page.locator(".siege-gold b")).to_have_text("333")
    for pad, name in ((0, "Railgun level 4"), (1, "Cannon level 3"), (4, "Cryo level 2")):
        expect(page.locator(siege_site(pad))).to_have_accessible_name(re.compile(rf"^Site {pad+1}\. {name}\b"))
    capture(page, "earlier-towers")
    before = page.evaluate(untouched)
    put_away(page)
    tap(page, GO)
    expect(page.locator(GO)).to_have_attribute("data-step", "running")
    assert page.evaluate(untouched) == before, "The original save changed"

    keep(page, home + "?campaign=standard&map=vega", {"siege-standard:1": SAVED_AT_WAVE_4}, EARLIER_TOWERS | dict(sector="vega"))
    expect(wave).to_have_text("Wave 4/30")
    for pad, name in ((0, "Gunner"), (1, "Science"), (5, "Marksman")):
        expect(page.locator(siege_site(pad))).to_have_accessible_name(re.compile(rf"^Site {pad+1}\. {name}\b"))
    capture(page, "earlier-hero")
    tap(page, ".siege-wave")
    second = page.locator(".siege-second")
    expect(second).to_contain_text("wave 14")
    capture(page, "two-games")
    tap(page, ".siege-second")
    expect(wave).to_have_text("Wave 14/30")

    keep(page, home, {"siege-standard:1": WON_TEN_WAVES, "siege-standard-record:1": WON_RECORD})
    expect(wave).to_have_text("Wave 11/30")
    expect(page.locator(GO)).to_have_attribute("data-step", "ready")
    expect(page.locator(siege_site(0))).to_have_accessible_name(re.compile("Minigun"))
    capture(page, "earlier-win")
    tap(page, ".siege-wave")
    expect(page.locator(".siege-place[data-map=vega] .siege-medals [data-state=earned]")).to_have_count(2)

    keep(page, home + "?campaign=standard#run=" + SENT_RUN, {})
    expect(page.locator(".siege-arrival")).to_contain_text("wave 4")
    tap(page, ".siege-arrival button")
    expect(wave).to_have_text("Wave 4/30")
    expect(page.locator(siege_site(5))).to_have_accessible_name(re.compile("Marksman"))
    capture(page, "earlier-link")


SHARES = {(390, 844): .70, (390, 664): .66, (320, 568): .62, (430, 932): .70, (768, 1024): .62,
          (844, 390): .68, (667, 375): .66, (1366, 768): .70, (1920, 945): .74}


def settle_layout(page: Page, facing: str) -> None:
    """Wait for the resize observer and any closing panel slide to finish before measuring or shooting."""
    expect(page.locator("#siege")).to_have_attribute("data-map", facing)
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 260))))")


def fills_screen(page: Page) -> None:
    """Every screen gives most of itself to the 900 by 576 map, not counting the ground painted around it."""
    shares = {}
    for (w, h), least in SHARES.items():
        page.set_viewport_size(dict(width=w, height=h))
        settle_layout(page, "upright" if h > w else "wide")
        box = page.locator(".siege-map").bounding_box()
        shares[f"{w}x{h}"] = share = round(box["width"] * box["height"] / (w * h), 3)
        log("map-share", width=w, height=h, share=share, least=least)
        assert share >= least, (w, h, share, least)
        sides = sorted((box["width"], box["height"]))
        assert abs(sides[0] - .64 * sides[1]) < 1, box
        for key in (GO, ".siege-more", ".siege-strip", ".siege-map"):
            expect(page.locator(key)).to_be_in_viewport(ratio=.99)
        if h > w:
            board = page.locator(".siege-board").bounding_box()
            assert board["width"] == w and h - board["height"] <= 140, board
        for pad in range(10):
            hit = page.locator(siege_site(pad)).evaluate("""node => {
                const { left, top, width, height } = node.getBoundingClientRect()
                return width >= 44 && document.elementFromPoint(left + width / 2, top + height / 2) === node
            }""")
            assert hit, f"Site {pad+1} is covered or too small at {w}x{h}"
    log("map-shares", **shares)


def battlefield(page: Page) -> None:
    """Hold the phone both ways through planning and a fight, with orders open over the lowest squad."""
    page.set_viewport_size(dict(width=390, height=664))
    page.goto(page.url.split("?")[0] + "?campaign=standard")
    go, panel, root = page.locator(GO), page.locator(".siege-panel"), page.locator("#siege")
    expect(panel).to_be_hidden()
    fills_screen(page)
    page.set_viewport_size(dict(width=390, height=664))
    settle_layout(page, "upright")
    expect(panel).to_be_hidden()
    capture(page, "upright-planning")

    for pad in (3, 7, 8, 9):
        site = page.locator(siege_site(pad))
        site.tap()
        expect(site).to_have_attribute("aria-pressed", "true")
        page.wait_for_timeout(320)
        seen, sheet = site.bounding_box(), panel.bounding_box()
        log("sheet", pad=pad, site=seen, sheet=sheet)
        assert sheet["height"] <= .42 * 664, sheet
        assert seen["y"] + seen["height"] <= sheet["y"] + 1 and seen["y"] > 44, (seen, sheet)
        assert panel.evaluate("node => node.scrollHeight <= node.clientHeight"), pad
        if pad != 9:
            put_away(page)
    capture(page, "upright-recruit")
    tap(page, siege_card("Infantry"))
    expect(page.locator(siege_site(9))).to_have_accessible_name(re.compile("Infantry"))
    page.wait_for_timeout(320)
    assert panel.bounding_box()["height"] <= .42 * 664 and panel.evaluate("node => node.scrollHeight <= node.clientHeight")
    capture(page, "upright-squad")
    # Mid-slide, a tap still means the site under the finger.
    put_away(page)
    page.locator(siege_site(8)).tap()
    # The map eases out. Aim while it still moves, but slowly enough that the site is where it was measured.
    page.evaluate("""() => new Promise(slow => {
        const world = document.querySelector('.siege-world')
        const at = () => world.getBoundingClientRect().y
        let last = at(), moved = false
        const look = () => {
            const step = Math.abs(at() - last)
            last = at()
            moved ||= step > 5
            moved && step < 5 ? slow() : requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
    })""")
    moving = page.locator(siege_site(5)).bounding_box()
    page.touchscreen.tap(moving["x"] + moving["width"]/2, moving["y"] + moving["height"]/2)
    expect(page.locator(siege_site(5))).to_have_attribute("aria-pressed", "true")
    # A tap on the open map only puts the sheet away.
    hero = "() => { const { start, plan } = JSON.parse(localStorage.getItem('xeno-watch:siege-standard:1')); return plan.filter(o => o.kind === 'move').length }"
    walks = page.evaluate(hero)
    page.locator(".siege-board").tap(position=dict(x=12, y=60))
    expect(panel).to_be_hidden()
    assert page.evaluate(hero) == walks

    brief(page)
    for part in (".siege-brief", ".siege-rail", ".siege-army", ".siege-hero", ".siege-manifest"):
        expect(page.locator(part)).to_be_visible()
    capture(page, "upright-briefing")
    press(page, "Escape")
    expect(panel).to_be_hidden()

    # Down the screen is along the wide map, and every walk is saved in wide coordinates.
    last = "() => JSON.parse(localStorage.getItem('xeno-watch:siege-standard:1')).plan.findLast(o => o.kind === 'move')"
    walk(page, 435, 290)
    before = page.evaluate(last)
    press(page, "ArrowDown")
    after = page.evaluate(last)
    log("arrow-down", before=before, after=after)
    assert abs(before["x"] - 435) < 3 and abs(before["y"] - 290) < 3, before
    assert round(after["x"] - before["x"]) == 45 and round(after["y"] - before["y"]) == 0, (before, after)

    tap(page, GO)
    expect(go).to_have_attribute("data-step", "running")
    page.wait_for_timeout(2500)
    capture(page, "upright-battle")
    for w, h, facing in [(844, 390, "wide"), (390, 844, "upright"), (667, 375, "wide"), (720, 720, "wide"), (390, 664, "upright")]:
        page.set_viewport_size(dict(width=w, height=h))
        settle_layout(page, facing)
        expect(go).to_have_attribute("data-step", "running")
        expect(page.locator(siege_site(9))).to_have_accessible_name(re.compile("Infantry"))
        capture(page, f"turned-{w}x{h}")
    tap(page, siege_site(9))
    expect(panel).to_be_visible()
    expect(go).to_have_attribute("data-step", "running")
    put_away(page)

    page.set_viewport_size(dict(width=1366, height=768))
    page.reload()
    expect(go).to_be_enabled()
    army = page.locator(".siege-army").bounding_box()
    tap(page, GO)
    expect(go).to_have_attribute("data-step", "running")
    assert page.locator(".siege-army").bounding_box() == army, "The squads moved when the wave started"


def retreat(page: Page) -> None:
    """Lose with too few squads, go back to a better wave and reload there."""
    page.set_viewport_size(dict(width=390, height=844))
    page.goto(page.url.split("?")[0] + "?campaign=standard")
    go, shields = page.locator(GO), page.locator(".siege-shields b")
    wave, back = page.locator(".siege-wave b"), page.locator(".siege-back")
    enlist(page)
    starts = {}
    for number in range(1, 11):
        expect(wave).to_have_text(f"Wave {number}/30")
        starts[number] = (shields.inner_text(), page.locator(".siege-gold b").inner_text())
        expect(go).to_be_enabled()
        controls = [page.locator(key) for key in (".siege-map", ".siege-strip", ".siege-actions", GO)]
        places = [control.bounding_box() for control in controls]
        tap(page, GO)
        expect(go).to_have_attribute("data-step", "running")
        moved = [control.bounding_box() for control in controls[:-1]]
        assert moved == places[:-1], f"The screen moved when the wave started: {places} {moved}"
        if number == 1:
            tap(page, ".siege-pace")
            tap(page, ".siege-pace")
        expect(go).not_to_have_attribute("data-step", "running", timeout=60000)
        if go.get_attribute("data-step") == "lost":
            break
    assert number > 1 and go.get_attribute("data-step") == "lost", starts
    if back.is_hidden():
        # One loss that began with plenty of shields offers nothing yet. A second one leads with the way back.
        expect(go).to_be_enabled()
        tap(page, GO)
        expect(go).to_have_attribute("data-step", "ready")
        expect(go).to_be_enabled()
        tap(page, GO)
        expect(go).to_have_attribute("data-step", "lost", timeout=60000)
        expect(page.locator(".siege-actions")).to_have_attribute("data-detour", "lead")
    expect(back).to_have_text(re.compile(r"^Go back to wave \d+ with \d+ shields?$"))
    target, held = map(int, re.findall(r"\d+", back.inner_text()))
    log("way-back", lost=number, target=target, shields=held, starts=starts)
    assert target < number and starts[target][0] == str(held)
    expect(back).to_be_enabled()
    capture(page, "way-back")
    tap(page, ".siege-back")
    for _ in range(2):
        expect(wave).to_have_text(f"Wave {target}/30")
        expect(shields).to_have_text(starts[target][0])
        expect(page.locator(".siege-gold b")).to_have_text(starts[target][1])
        expect(go).to_have_attribute("data-step", "ready")
        log("reload")
        page.reload()
    tap(page, ".siege-more")
    tap(page, '.siege-menu button:has-text("Tell the makers")')
    sent = page.locator(".siege-link").input_value()
    log("link", characters=len(sent.splitlines()[-1]))
    assert len(sent.splitlines()[-1]) < 400, sent


def voice(page: Page) -> None:
    """Speak a note to the makers through a stand-in recognizer, on the usual and the narrowest phone."""
    browser = page.context.browser
    for width, height in ((390, 844), (320, 568)):
        ctx = browser.new_context(viewport=dict(width=width, height=height), has_touch=True, device_scale_factor=2)
        configure_timeouts(ctx)
        ctx.add_init_script("""
            window.ears = []
            window.SpeechRecognition = window.webkitSpeechRecognition = class {
                constructor() { this.calls = []; ears.push(this) }
                start() { this.calls.push('start'); this.onstart() }
                stop() { this.calls.push('stop'); this.onend() }
                abort() { this.calls.push('abort') }
                say(...phrases) { this.onresult({ results: phrases.map(transcript => [{ transcript }]) }) }
            }""")
        phone = ctx.new_page()
        problems = []
        phone.on("pageerror", lambda e: problems.append(str(e)))
        phone.goto((LIVE if args.live else local_files(phone)) + "?campaign=standard")
        go = phone.locator(GO)
        expect(go).to_have_attribute("data-step", "ready")
        note, sent = phone.locator(".siege-words"), phone.locator(".siege-link")
        mic, status = phone.locator(".siege-mic"), phone.locator(".siege-hearing")
        calls = lambda: phone.evaluate("ears.at(-1).calls")

        def open_note() -> None:
            tap(phone, ".siege-more")
            tap(phone, '.siege-menu button:has-text("Tell the makers")')
            expect(mic).to_have_attribute("aria-pressed", "false")

        open_note()
        expect(mic).to_have_accessible_name("Speak your note")
        assert phone.evaluate("ears.length") == 0, "Something listened before the tap"
        box, around = mic.bounding_box(), note.bounding_box()
        log("microphone", width=width, button=box, note=around)
        assert box["width"] >= 44 and box["height"] >= 44, box
        assert box["x"] >= around["x"] and box["x"] + box["width"] <= around["x"] + around["width"], (box, around)
        assert box["y"] >= around["y"] and box["y"] + box["height"] <= around["y"] + around["height"], (box, around)
        assert phone.locator(".siege-menu").evaluate("node => node.scrollWidth <= node.clientWidth")
        capture(phone, f"voice-idle-{width}")

        note.fill("Wave 5:")
        phone.wait_for_timeout(100)
        before = mic.bounding_box()["y"]
        tap(phone, ".siege-mic")
        expect(mic).to_have_attribute("aria-pressed", "true")
        expect(mic).to_have_accessible_name("Stop listening")
        expect(status).to_have_text("Listening. Tap again to stop.")
        phone.wait_for_timeout(200)  # The press animation nudges the button for 0.14s.
        moved = abs(mic.bounding_box()["y"] - before)
        assert moved < 1, f"The button moved {moved}px from under the finger"
        phone.evaluate("ears.at(-1).say('the boss is', 'the boss is great fun')")
        expect(note).to_have_value("Wave 5: the boss is great fun")
        assert "\nWave 5: the boss is great fun\n" in sent.input_value(), sent.input_value()
        expect(phone.locator(".siege-menu .siege-tray button").last).to_be_enabled()
        phone.wait_for_timeout(200)
        capture(phone, f"voice-listening-{width}")
        tap(phone, ".siege-mic")
        expect(mic).to_have_attribute("aria-pressed", "false")
        assert calls() == ["start", "stop"], calls()

        # Every one of these is a shortcut on the battlefield.
        saved = phone.evaluate("JSON.stringify(localStorage)")
        note.press("End")
        phone.keyboard.type(" nab1 zim")
        phone.keyboard.press("ArrowLeft")
        expect(note).to_have_value("Wave 5: the boss is great fun nab1 zim")
        mic.focus()
        phone.keyboard.press("Space")
        expect(mic).to_have_attribute("aria-pressed", "true")
        expect(go).to_have_attribute("data-step", "ready")
        assert phone.evaluate("JSON.stringify(localStorage)") == saved, "A key reached the game"

        log("close-while-listening")
        tap(phone, ".siege-menu .siege-go")
        phone.wait_for_function("ears.at(-1).calls.includes('abort')")
        open_note()
        tap(phone, ".siege-mic")
        phone.evaluate("ears.at(-1).onerror({ error: 'not-allowed' })")
        expect(mic).to_be_hidden()
        expect(status).to_have_text("The microphone is not allowed. You can type instead.")
        note.fill("Typed")
        assert "\nTyped\n" in sent.input_value(), sent.input_value()
        capture(phone, f"voice-refused-{width}")
        assert not problems, problems
        ctx.close()


def plan_first_wave(page: Page) -> None:
    go, gold = page.locator(GO), page.locator(".siege-gold b")
    site = page.locator(siege_site(2))
    expect(page.locator(".siege-wave b")).to_have_text("Wave 1/30")
    enlist(page)
    rallied = re.compile(r"^Site 3\. Infantry, rallied\b")
    expect(site).to_have_accessible_name(rallied)
    beacon = page.locator(".siege-beacon")
    expect(beacon.locator("b")).to_be_visible()
    expect(beacon).to_contain_text("Walk here")
    expect(go).to_be_enabled()
    capture(page, "footprint")
    spot, box = beacon.bounding_box(), page.locator(".siege-map").bounding_box()
    page.locator(".siege-map").tap(position=dict(x=spot["x"]-box["x"], y=spot["y"]-box["y"]))
    expect(beacon.locator("b")).to_be_hidden()
    expect(page.locator(".siege-line")).to_contain_text("Follow the fight")
    expect(site).to_have_accessible_name(rallied)
    tap(page, siege_site(2))
    aim_weakest(page)
    recruited = gold.inner_text()
    assert train(page, 2, "Demolition")
    tap(page, ".siege-undo")
    expect(site).to_have_accessible_name(rallied)
    expect(gold).to_have_text(recruited)
    assert train(page, 2, "Demolition")
    planned = gold.inner_text()
    capture(page, "trained")

    tap(page, GO)
    expect(go).to_have_attribute("data-step", "running")
    tap(page, GO)
    expect(go).to_have_attribute("data-step", "paused")
    walk(page, 435, 290)
    expect(page.locator(".siege-note")).to_contain_text("move queued")
    tap(page, siege_site(5))
    expect(page.get_by_role("button", name="Move queued")).to_be_visible()
    tap(page, ".siege-close")
    for w, h in [(320,568), (568,320), (390,844)]:
        page.set_viewport_size(dict(width=w, height=h))
        for key in (GO, ".siege-pace", ".siege-power", ".siege-more"):
            expect(page.locator(key)).to_be_in_viewport(ratio=.99)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), w
        capture(page, f"queued-move-{w}")

    log("reload-during-pause")
    page.reload()
    expect(go).to_have_attribute("data-step", "ready")
    expect(page.locator(".siege-wave b")).to_have_text("Wave 1/30")
    expect(gold).to_have_text(planned)
    tap(page, siege_site(5))
    expect(page.get_by_role("button", name="Send hero here")).to_be_visible()
    tap(page, siege_site(2))
    expect(site).to_have_accessible_name("Site 3. Demolition, rallied")
    expect_weakest(page)
    tap(page, ".siege-close")


def walk(page: Page, x: int, y: int) -> None:
    board = page.locator(".siege-map")
    box = board.bounding_box()
    upright = page.locator("#siege").get_attribute("data-map") == "upright"
    across, down = (1 - y/576, x/900) if upright else (x/900, y/576)
    log("tap-ground", x=x, y=y, upright=upright)
    board.tap(position=dict(x=box["width"]*across, y=box["height"]*down))
    # Touch browsers pull a near miss onto the closest button, which would open a squad instead.
    expect(page.locator(".siege-pad[aria-pressed=true]")).to_have_count(0)


def merge(page: Page, pad: int, partner: int) -> bool:
    """Turn two identical trained squads into a platoon on the first site."""
    put_away(page)
    tap(page, siege_site(pad))
    tap(page, ".siege-join")
    expect(page.locator(siege_site(partner))).to_have_attribute("data-partner", "")
    capture(page, "platoon-partners")
    tap(page, siege_site(partner))
    expect(page.locator(siege_site(pad))).to_have_accessible_name(re.compile(" platoon"))
    expect(page.locator(siege_site(partner))).to_have_accessible_name(re.compile(r"\. Empty$"))
    capture(page, "platoon")
    return True


def free_pinned(page: Page) -> bool:
    """Walk to the pinned squad. Only the hero's own rescue shows the note this waits for."""
    note = page.locator(".siege-note")
    pinned = page.locator(".siege-pad[aria-label*=pinned]")
    if not pinned.count() or not page.locator(".siege-beacon b").is_visible():
        return False
    pinned.first.tap()
    capture(page, "pinned")
    try:
        expect(note).to_contain_text("Freed", timeout=3500)
    except AssertionError:
        return False
    log("freed-by-hero")
    return True


def nuke(page: Page) -> None:
    button = page.locator(".siege-nuke")
    squads = page.locator(".siege-pad:not([aria-label$=Empty])")
    held = squads.count()
    ready = page.locator(".siege-nuke:not([aria-disabled])")
    expect(ready).to_be_visible(timeout=20000)
    tap(page, ".siege-nuke")
    expect(page.locator(".siege-fallout")).to_contain_text("You lose these 2 defenders")
    expect(page.locator("#siege")).to_have_attribute("data-moment", "paused")
    for width, height in ((1366, 768), (600, 780), (320, 568), (390, 844)):
        page.set_viewport_size(dict(width=width, height=height))
        page.wait_for_timeout(400)  # The panel slides in, so an earlier picture shows it cut off.
        capture(page, f"nuke-confirm-{width}")
        cut = page.locator(".siege-fallout").evaluate("""node => {
            const panel = node.closest('.siege-panel'), text = node.getBoundingClientRect()
            const buttons = document.querySelector('.siege-actions').getBoundingClientRect()
            return { scrolls: panel.scrollHeight - panel.clientHeight, behind: text.bottom - buttons.top, across: text.left < buttons.right && text.right > buttons.left }
        }""")
        log("nuke-text", width=width, **cut)
        assert cut["scrolls"] <= 1 and not (cut["across"] and cut["behind"] > 0), (width, cut)
    page.locator(".siege-board").tap(position=dict(x=5, y=60))
    expect(page.locator(".siege-fallout")).to_have_count(0)
    expect(squads).to_have_count(held)
    expect(page.locator(GO)).to_have_attribute("data-step", "running")
    expect(ready).to_be_visible(timeout=20000)
    tap(page, ".siege-nuke")
    expect(button).to_have_accessible_name("Confirm the nuke")
    # A double tap must not fire it, so the confirming tap comes a moment later.
    page.wait_for_timeout(450)
    tap(page, ".siege-nuke")
    expect(button).to_be_hidden()
    expect(page.locator(".siege-call")).to_be_visible()
    brief(page)
    expect(page.locator(".siege-rebuild .siege-card")).to_have_count(2)
    capture(page, "nuke-rebuild")
    put_away(page)


# A mixed defense as it stood before these waves in a played campaign, with a second Marksman to merge on wave 7.
BEFORE = {
    7: '{"start":{"rank":2,"merit":68,"skills":["signals"],"hero":[100,286],"salvage":0,"tech":["anchor","repair"],"towers":[["dart","first",2],["tesla"],["cannon","first",3],null,null,["marksman"],["marksman"],null,["frost","first",1],null],"wave":6,"gold":200,"lives":20,"pops":129,"charge":0,"strikes":2,"totalDamage":0,"waveDamage":0,"bestShot":6,"waveBest":6,"retries":0,"contracts":0,"spent":910,"swarms":0,"barrage":14,"nuked":false,"seed":3,"nukes":1},"plan":[]}',
    12: '{"start":{"rank":3,"merit":143,"skills":["signals"],"hero":[453,281],"salvage":0,"tech":["anchor","repair","ward","alloy"],"towers":[["dart","first",3],["tesla"],["cannon","first",3],["storm","first",2],null,["railgun"],["rocket"],["nest"],["frost","first",3],null],"wave":11,"gold":99,"lives":20,"pops":359,"charge":12,"strikes":10,"totalDamage":0,"waveDamage":0,"bestShot":7,"waveBest":7,"retries":0,"contracts":0,"spent":2135,"swarms":0,"barrage":14,"nuked":false,"seed":2,"nukes":1},"plan":[]}',
    20: '{"start":{"rank":7,"merit":389,"skills":["signals","order","tempo"],"hero":[278,334],"salvage":0,"tech":["anchor","repair","ward","alloy","nova"],"towers":[["dart","first",4,"volley"],["tesla","first",4],["cannon","first",4,"quake"],["storm","first",4,"surge"],["minigun","first",4],["railgun","first",4],["rocket","first",4],["nest","first",4],["frost","first",4,"glacier"],["acid","first",4]],"wave":19,"gold":483,"lives":20,"pops":703,"charge":12,"strikes":27,"totalDamage":0,"waveDamage":0,"bestShot":8,"waveBest":3,"retries":0,"contracts":0,"spent":4779,"swarms":0,"barrage":10,"nuked":false,"seed":2,"nukes":2},"plan":[]}',
    30: '{"start":{"rank":9,"merit":881,"skills":["signals","order","tempo","quartermaster"],"hero":[495,268],"salvage":0,"tech":["anchor","repair","ward","alloy","nova","scope"],"towers":[["dart","first",5,"volley"],["tesla","first",5],["cannon","first",5,"quake"],["storm","first",5,"surge"],["minigun","first",5],["railgun","first",5],["rocket","first",5],["nest","first",5],["frost","first",5,"glacier"],["acid","first",5]],"wave":29,"gold":1353,"lives":20,"pops":1231,"charge":12,"strikes":49,"totalDamage":0,"waveDamage":0,"bestShot":11,"waveBest":9,"retries":0,"contracts":0,"spent":10709,"swarms":0,"barrage":10,"nuked":true,"seed":2,"nukes":1},"plan":[]}',
}


def campaign(page: Page) -> None:
    """Play waves 1 to 5 by touch, the big moments from saved games and one wave on each other map."""
    home = page.url.split("?")[0]
    page.set_viewport_size(dict(width=390, height=844))
    go, wave = page.locator(GO), page.locator(".siege-wave b")
    page.goto(home)
    expect(page.locator(".siege-mode")).to_have_text("Standard")
    expect(page.locator(".siege-where")).to_contain_text("Vega Rift")
    plan_first_wave(page)
    first_five(page)

    keep(page, home + "?campaign=standard&map=vega", {"siege-standard:1": BEFORE[7]})
    rift_and_flyover(page)
    for number, boss in ((12, "Mothership"), (20, "Regent"), (30, "Rift Titan")):
        keep(page, home + "?campaign=standard&map=vega", {"siege-standard:1": BEFORE[number]})
        expect(wave).to_have_text(f"Wave {number}/30")
        fight(page, number, boss)
        if number == 30:
            break
        expect(go).to_have_attribute("data-step", "ready")
        level = 4 if number == 12 else 5
        expect(page.locator(".siege-chapter")).to_contain_text(f"Level {level} is open")
        rewards = page.locator(".siege-chapter li b")
        expect(rewards.filter(has_text="Shields repaired")).to_have_count(1)
        expect(rewards.filter(has_text="150 bonus credits")).to_have_count(int(number == 20))
        capture(page, f"reward-{number}")
        tap(page, ".siege-onward")
        if number == 12:
            evolve_and_master(page)

    expect(go).to_have_attribute("data-step", "won")
    expect(page.locator(".siege-result")).to_contain_text("Vega Rift is safe")
    expect(page.locator(".siege-medals [data-state=earned]").first).to_be_visible()
    capture(page, "siege-victory")
    shields = page.locator(".siege-shields b").inner_text()
    page.reload()
    expect(page.locator(".siege-result")).to_contain_text("Vega Rift is safe")
    expect(page.locator(".siege-shields b")).to_have_text(shields)
    expect(go).to_be_enabled()
    tap(page, GO)
    expect(wave).to_have_text("Wave 31")
    # The rounds after a win grow until they win, so only the fight itself is certain.
    fight(page, 31, held=False)
    capture(page, "keep-going")

    for name, title in (("bloom", "Spore Hollow"), ("ember", "Ember Divide")):
        tap(page, ".siege-wave")
        expect(page.locator(".siege-place")).to_have_count(3)
        expect(page.locator(".siege-place[data-map=vega] .siege-stars [data-on]").first).to_be_visible()
        capture(page, f"maps-before-{name}")
        tap(page, f".siege-place[data-map={name}]")
        expect(page.locator(".siege-where")).to_contain_text(title)
        expect(wave).to_have_text("Wave 1/30")
        enlist(page, "cannon")
        put_away(page)
        enlist(page)
        put_away(page)
        fight(page, 1)
        expect(go).to_have_attribute("data-step", "ready")
        expect(wave).to_have_text("Wave 2/30")
        capture(page, f"after-one-wave-{name}")
    page.goto(home)
    expect(page.locator(".siege-where")).to_contain_text("Ember Divide")
    page.goto(home + "?campaign=standard&map=vega")
    expect(wave).to_have_text(re.compile("Wave 3[12]$"))


def choose(page: Page, *wanted: str) -> int:
    """Take every upgrade and hero order on offer, the wanted ones first, as the cards appear between waves."""
    cards, taken = page.locator(".siege-decision .siege-card"), 0
    # A panel that is sliding away keeps its old cards for a moment.
    page.wait_for_timeout(500)
    while cards.count():
        expect(cards.first).to_be_visible()
        names = page.locator(".siege-decision").first.locator(".siege-card b").all_inner_texts()
        name = next((name for name in wanted if name in names), names[0])
        log("choose", name=name, offered=names)
        page.locator(f'.siege-decision {siege_card(name)}').first.tap()
        page.wait_for_timeout(500)
        taken += 1
    return taken


def fight(page: Page, wave: int, boss: str | None = None, trips: tuple = (), during=None, held: bool = True) -> None:
    """Start a wave, then strike, call barrages and walk to a barrier the way the screen suggests."""
    go = page.locator(GO)
    expect(go).to_be_enabled()
    tap(page, GO)
    expect(go).to_have_attribute("data-step", "running")
    if during:
        during()
    while go.get_attribute("data-step") == "running" and page.locator(".siege-pace").inner_text() != "3×":
        tap(page, ".siege-pace")
    if boss:
        expect(page.locator(".siege-threat b")).to_have_text(boss, timeout=40000)
        capture(page, f"siege-boss-{wave}")
    orbit, power, beacon = page.locator(".siege-orbit"), page.locator(".siege-power"), page.locator('.siege-beacon[data-kind="strike"] b')
    deadline, moved, walks = time.monotonic() + 120, time.monotonic(), list(trips)
    while go.get_attribute("data-step") == "running" and time.monotonic() < deadline:
        try:
            if power.get_attribute("data-state") in ("ready", "breaker"):
                power.tap(timeout=700)
            elif orbit.get_attribute("data-state") == "ready" and (not boss or barrier_up(page)):
                orbit.tap(timeout=700)
            elif beacon.is_visible():
                spot = page.locator(".siege-beacon").evaluate("node => [parseFloat(node.style.left) / 100, parseFloat(node.style.top) / 100]")
                box = page.locator(".siege-map").bounding_box()
                page.locator(".siege-map").tap(position=dict(x=box["width"]*spot[0], y=box["height"]*spot[1]), timeout=700)
            elif walks and time.monotonic() - moved > 3:
                walk(page, *walks.pop(0))
                moved = time.monotonic()
        except TimeoutError:
            log("wave-ended-first")
        page.wait_for_timeout(60)
    log("wave-over", wave=wave, step=go.get_attribute("data-step"), hud=page.locator(".siege-hud").inner_text().splitlines())
    assert go.get_attribute("data-step") in ("ready", "won", *([] if held else ["lost"])), f"Wave {wave} ended {go.get_attribute('data-step')}"


def barrier_up(page: Page) -> bool:
    return page.locator(".siege-barrier").evaluate("node => node.getBoundingClientRect().width > 1")


def first_five(page: Page) -> None:
    """Towers and squads from earned credits, the wave 3 draft and the first boss."""
    orders = [(1, "Cannon"), (0, "Infantry"), (0, "Gunner"), (5, "Infantry"), (5, "Marksman"), (1, "Level 2"), (8, "Cryo")]
    front = (200, 270)
    for wave in range(1, 6):
        expect(page.locator(".siege-wave b")).to_have_text(f"Wave {wave}/30")
        expect(page.locator(GO)).to_be_enabled()
        taken = choose(page, "Signals", "Long Sight")
        assert wave != 4 or taken, "Clearing wave 3 offered no upgrade"
        put_away(page)
        while orders and improve(page, *orders[0]):
            orders.pop(0)
        put_away(page)
        brief(page)
        expect(page.locator(".siege-brief")).to_be_visible()
        if wave == 1:
            expect(page.locator(".siege-route li")).to_have_count(7)
            expect(page.locator(".siege-goals li")).to_have_count(3)
        if wave == 5:
            expect(page.locator(".siege-forecast")).to_contain_text("the rift opens")
        put_away(page)
        walk(page, *front)
        fight(page, wave, "Shield Captain" if wave == 5 else None)
    expect(page.locator(".siege-chapter")).to_contain_text("Advanced squads are open")
    capture(page, "reward-5")
    tap(page, ".siege-onward")


def improve(page: Page, pad: int, name: str) -> bool:
    """Build, train or raise a site, or say that the credits are still short."""
    site = page.locator(siege_site(pad))
    if site.get_attribute("aria-pressed") != "true":
        put_away(page)
        tap(page, siege_site(pad))
    card = page.locator(f".siege-panel {siege_card(name)}").first
    if card.get_attribute("aria-disabled"):
        return False
    before = site.get_attribute("aria-label")
    card.tap()
    expect(site).not_to_have_attribute("aria-label", before)
    return True


def evolve_and_master(page: Page) -> None:
    """Behind the Mothership a level 3 tower evolves and an advanced squad reaches level 4."""
    choose(page)
    put_away(page)
    assert improve(page, 2, "Quake")
    expect(page.locator(siege_site(2))).to_have_accessible_name(re.compile("Quake level 4"))
    capture(page, "evolved-tower")
    assert improve(page, 1, "Level 4")
    expect(page.locator(siege_site(1))).to_have_accessible_name(re.compile("Shock Team level 4"))
    capture(page, "level-4-squad")
    put_away(page)


def rift_and_flyover(page: Page) -> None:
    """Merge a platoon, down the research ship, free a pinned defender, use the nuke, rebuild and sign a contract."""
    merge(page, 5, 6)
    put_away(page)
    call = page.locator(".siege-call")

    def divert() -> None:
        tap(page, ".siege-call")
        expect(call).to_contain_text("Stand down")
        deadline = time.monotonic() + 40
        while not free_pinned(page):
            assert page.locator(GO).get_attribute("data-step") == "running", "Wave 7 ended before the hero could free anyone"
            assert time.monotonic() < deadline, "The hero freed nobody"
            page.wait_for_timeout(40)
        nuke(page)

    walk(page, 430, 300)
    fight(page, 7, during=divert)
    expect(page.locator(".siege-wave b")).to_have_text("Wave 8/30")
    choose(page)
    page.reload()
    put_away(page)
    expect(call).to_contain_text("Rebuild")
    brief(page)
    rebuild = page.locator(".siege-rebuild .siege-card:not([aria-disabled])")
    while rebuild.count():
        rebuild.first.tap()
        page.wait_for_timeout(300)
    offer = page.locator(".siege-contract")
    expect(offer).to_contain_text("times as tough")
    pay = offer.locator("p b").inner_text()
    offer.locator("button").tap()
    expect(offer).to_have_attribute("data-accepted", "")
    capture(page, "contract")
    put_away(page)
    fight(page, 8, trips=((560, 220), (200, 270)))
    expect(page.locator(".siege-note")).to_contain_text("Contract paid " + pay)
    capture(page, "contract-reward")


def scout(page: Page, wave: int) -> None:
    """Inspect the incoming fleet without starting the wave."""
    tap(page,"#fleet")
    expect(page.locator("#modalTitle")).to_have_text(f"Wave {wave} · Incoming")
    expect(page.locator(".bossRoute b")).to_have_count(3)
    expect(page.locator(".bossRoute .cleared")).to_have_count(int(wave>12)+int(wave>20))
    expect(page.locator(".scoutRow").first).to_be_visible()
    expect(page.locator("#actions button")).to_be_in_viewport(ratio=.99,timeout=1500)
    capture(page, f"scout-{wave}")
    tap(page,"#actions button")


def buy_orders(page: Page, orders: list[tuple[int, str, int]]) -> None:
    """Use the price shown for each action. Later levels require a boss clear."""
    paths = {"dart":"rail","cannon":"siege","frost":"prism","storm":"surge"}
    while orders:
        pad, tower, level = orders[0]
        site = f"#pad{pad}"
        if level == 1:
            price = int(page.locator(f"#{tower} .price").inner_text())
            if int(page.locator("#gold").inner_text()) < price:
                return
            tap(page, f"#{tower}")
            tap(page, site)
        else:
            tap(page, site)
            action = "#evolve" if level == 4 else "#buyLevel"
            if not page.locator(action).count():
                assert level in (4,5)
                tap(page,"#cancel")
                return
            price = int(page.locator(action+" .price").inner_text())
            balance = int(page.locator("#gold").inner_text())
            if balance < price:
                tap(page,"#cancel")
                return
            tap(page, action)
            if level == 4:
                expect(page.locator("#paths button")).to_have_count(2)
                for card in page.locator("#paths button").all():
                    expect(card).to_be_in_viewport(ratio=.99,timeout=1500)
                capture(page, f"paths-{tower}-{pad}")
                tap(page, f'[data-path="{paths[tower]}"]')
            expect(page.locator("#gold")).to_have_text(str(balance-price))
            expect(page.locator(site)).to_have_accessible_name(re.compile(f"level {level} site {pad+1}$"))
            tap(page,"#cancel")
        orders.pop(0)


def defend(page: Page, team: list[tuple[int, str]]) -> None:
    orders = [(pad,tower,level) for level in range(1,6) for pad,tower in team]
    for wave in range(1, 31):
        expect(page.locator("#wave")).to_have_text(f"{wave}/30")
        buy_orders(page, orders)
        if wave in (13,14,17,20,21,30):
            scout(page,wave)
        # The incoming boss stands alone at its portal, where the other portals show a pair of ships.
        warned = page.locator("#incoming > span").evaluate_all("spans => spans.flatMap((span, lane) => span.childElementCount === 1 ? [lane] : [])")
        if wave == 20:
            incoming_visible(page)
            capture(page, "incoming-20")
        tap(page, "#start")
        expect(page.locator("#start")).to_be_disabled()
        if args.feature == "bloom" and wave == 4:
            expect(page.locator('#fleet [title^="Drone"]')).to_be_visible(timeout=15000)
            capture(page, "hatch")
        if wave in (12,20,30):
            name = {12:"Mothership",20:"Regent",30:"Rift Titan"}[wave]
            expect(page.locator("#bossMeter")).to_be_visible(timeout=24000)
            expect(page.locator("#bossName")).to_have_text(name)
            expect(page.locator("#bossHealth")).to_have_text(re.compile("[1-9][0-9]*"))
            if args.feature == "bloom" and wave == 30:
                measure_combat(page, "spore-hollow-titan")
            capture(page, f"boss-{wave}")
            lane = page.evaluate("state.enemies.find(ship => RULES.enemies[ship.type].barrier).lane")
            log("boss-portal", wave=wave, warned=warned, arrived=lane)
            assert warned == [lane], f"Wave {wave} warned about portal {warned} and the boss used {lane}"
            for phase in range(2 if wave==30 else 1):
                expect(page.locator("#weaponName")).to_have_text("Break barrier", timeout=30000)
                # Allow a human reaction before tapping, including at 3× speed.
                page.wait_for_timeout(650)
                expect(page.locator("#bossMeter")).to_be_enabled(timeout=500)
                expect(page.locator("#bossName")).to_have_text("Tap to break")
                capture(page,f"barrier-{wave}-{phase+1}")
                tap(page, "#bossMeter" if phase else "#strike")
                expect(page.locator("#weaponName")).to_have_text("Orbital strike")
                expect(page.locator("#drive")).to_contain_text("Overdrive")
                capture(page, f"overdrive-{wave}-{phase+1}")
        expect(page.locator("#start:enabled, dialog[open]").first).to_be_visible(timeout=60000)
        if wave in (3, 6, 9):
            tech = {3:"winter", 6:"shatter", 9:"drive"}[wave]
            capture(page, f"offer-{wave}")
            tap(page, f'[data-tech="{tech}"]')
            expect(page.locator("#modal")).to_be_hidden()
        if wave in (12,20):
            title = "Evolution unlocked" if wave==12 else "Level 5 unlocked"
            expect(page.locator("#modalTitle")).to_have_text(title)
            capture(page,f"unlocked-{wave}")
            tap(page,"#actions button")
        capture(page, f"after-{wave:02}")
    expect(page.locator("#modalTitle")).to_have_text("Sector secured!")
    expect(page.locator(".badge .earned").first).to_be_visible()
    expect(page.locator(".goals div")).to_have_count(3)
    for button in page.locator("#actions button").all():
        expect(button).to_be_in_viewport(ratio=.99)


@contextlib.contextmanager
def _terminate_cleanly():
    """Turn SIGTERM/SIGHUP into SystemExit so finally closes the browser cleanly."""
    signals = [signal.SIGTERM]
    if hasattr(signal, "SIGHUP"):
        signals.append(signal.SIGHUP)
    previous = {}

    def handle(signum, _frame):
        raise SystemExit(128 + signum)

    for sig in signals:
        with contextlib.suppress(OSError, ValueError):
            previous[sig] = signal.signal(sig, handle)
    try:
        yield
    finally:
        for sig, old in previous.items():
            with contextlib.suppress(OSError, ValueError):
                signal.signal(sig, old)


def run() -> None:
    global site_root
    errors.clear()
    site_root = None
    with _terminate_cleanly(), sync_playwright() as pw:
        if args.engine == "webkit":
            browser = pw.webkit.launch()
        else:
            browser = pw.chromium.launch(**chromium_launch_options(args.engine))
        try:
            pids = []
            if args.engine != "webkit":
                session = browser.new_browser_cdp_session()
                processes = session.send("SystemInfo.getProcessInfo")["processInfo"]
                pids = [p["id"] for p in processes]
            log("launch", engine=args.engine, version=browser.version, pids=pids)
            ctx = browser.new_context(viewport=dict(width=1366, height=768), has_touch=True)
            page = ctx.new_page()
            configure_timeouts(page)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("requestfailed", lambda r: log("request-failed", url=r.url, reason=r.failure))
            page.on("response", lambda r: log("http-error", status=r.status, url=r.url) if r.status >= 400 else None)
            page.on("download", lambda d: log("download", name=d.suggested_filename))
            try:
                site = None if args.live else snapshot_site(args.root, out / "site")
                site_root = site
                url = LIVE if site is None else (site / "index.html").as_uri()
                if args.feature in ("offline", "layout", "sectors", "checkpoint", "endurance", "research", "workshop", "blitz", "guide", "visibility", "team", "performance", "campaign", "arrival", "retreat", "battlefield", "voice") and site is not None:
                    url = local_files(page, site)
                page.goto(url + TOWERS)
                doctor(page)
                capture(page, "start")
                if args.command == "drive":
                    journeys[args.feature](page)
                assert not errors, errors
            except Exception as exc:
                log("failure", reason=str(exc), errors=errors)
                page.screenshot(path=out / "failure.png")
                raise
            finally:
                site_root = None
                ctx.close()
        finally:
            browser.close()
            log("cleanup", disconnected=not browser.is_connected())
    assert (out / "start.png").stat().st_size > 0
    log("pass")
    print("PASS", args.command, args.feature or "")


if __name__ == "__main__":
    journeys = {"layout": layout, "placement": placement, "towers": towers, "offline": offline,
                "battle": battle, "endurance": endurance, "swarm": swarm,
                "targeting": targeting, "research": research, "sectors": sectors,
                "bloom": bloom, "ember": ember, "checkpoint": checkpoint, "workshop": workshop, "blitz": blitz, "guide": guide, "visibility": visibility, "team": team, "performance": performance, "campaign": campaign, "voice": voice, "arrival": arrival, "retreat": retreat, "battlefield": battlefield}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["launch", "doctor", "drive"])
    parser.add_argument("feature", choices=journeys, nargs="?")
    parser.add_argument("--engine", choices=["chrome", "chromium", "webkit"], default="chrome")
    target = parser.add_mutually_exclusive_group()
    target.add_argument("--root", type=Path, default=ROOT)
    target.add_argument("--live", action="store_true")
    args = parser.parse_args()
    if (args.command == "drive") != bool(args.feature):
        parser.error("Only drive takes a feature and requires one.")
    evidence = evidence_root()
    evidence.mkdir(parents=True, exist_ok=True)
    out = Path(tempfile.mkdtemp(prefix=datetime.datetime.now().strftime("%Y%m%d-%H%M%S-"), dir=evidence))
    print(out, flush=True)
    run()
