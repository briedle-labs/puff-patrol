"""Unit tests for Saucer Siege's verification harness startup and timeouts."""

from __future__ import annotations

import importlib.util
import os
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

CONTROL_PATH = Path(__file__).with_name("control.py")


def _load_control():
    fake_pw_mod = types.ModuleType("playwright")
    fake_sync = types.ModuleType("playwright.sync_api")
    for name in ("JSHandle", "Page", "TimeoutError", "expect", "sync_playwright"):
        setattr(fake_sync, name, object)
    fake_pw_mod.sync_api = fake_sync  # type: ignore[attr-defined]
    spec = importlib.util.spec_from_file_location("saucer_siege_control", CONTROL_PATH)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    with mock.patch.dict(
        sys.modules,
        {"playwright": fake_pw_mod, "playwright.sync_api": fake_sync},
    ):
        spec.loader.exec_module(module)
    return module


class _FakePage:
    def __init__(self, events: list[tuple]) -> None:
        self._events = events

    def set_default_timeout(self, ms: int) -> None:
        self._events.append(("set_default_timeout", ms))

    def set_default_navigation_timeout(self, ms: int) -> None:
        self._events.append(("set_default_navigation_timeout", ms))

    def on(self, *_args, **_kwargs) -> None:
        pass

    def goto(self, url: str) -> None:
        self._events.append(("goto", url))

    def screenshot(self, *, path: Path) -> None:
        Path(path).write_bytes(b"png")


class _FakeContext:
    def __init__(self, events: list[tuple]) -> None:
        self._events = events
        self.page = _FakePage(events)

    def new_page(self) -> _FakePage:
        return self.page

    def close(self) -> None:
        self._events.append(("ctx.close",))


class _FakeSession:
    def send(self, _method: str) -> dict:
        return {"processInfo": []}


class _FakeBrowser:
    version = "test-browser"

    def __init__(self, events: list[tuple]) -> None:
        self._events = events

    def new_browser_cdp_session(self) -> _FakeSession:
        return _FakeSession()

    def new_context(self, **_kwargs) -> _FakeContext:
        return _FakeContext(self._events)

    def close(self) -> None:
        self._events.append(("browser.close",))

    def is_connected(self) -> bool:
        return False


class _FakeLauncher:
    def __init__(self, name: str, launches: list[tuple[str, dict]], events: list[tuple]) -> None:
        self._name = name
        self._launches = launches
        self._events = events

    def launch(self, **kwargs) -> _FakeBrowser:
        self._launches.append((self._name, kwargs))
        return _FakeBrowser(self._events)


class _FakePlaywrightCM:
    def __init__(self, launches: list[tuple[str, dict]], events: list[tuple]) -> None:
        self.webkit = _FakeLauncher("webkit", launches, events)
        self.chromium = _FakeLauncher("chromium", launches, events)

    def __enter__(self):
        return self

    def __exit__(self, *_exc) -> None:
        pass


class ControlStartupTests(unittest.TestCase):
    def _run_launch(self, engine: str, env_patch: dict[str, str | None]):
        control = _load_control()
        launches: list[tuple[str, dict]] = []
        events: list[tuple] = []
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            out = root / "out"
            out.mkdir()
            (root / "index.html").write_text("<!doctype html>", encoding="utf-8")
            control.args = types.SimpleNamespace(
                command="launch",
                feature=None,
                engine=engine,
                root=root,
                live=False,
            )
            control.out = out

            def fake_capture(_page, name: str) -> None:
                (out / f"{name}.png").write_bytes(b"png")

            clean_env = {k: v for k, v in os.environ.items() if k not in env_patch}
            clean_env.update({k: v for k, v in env_patch.items() if v is not None})
            with (
                mock.patch.dict(os.environ, clean_env, clear=True),
                mock.patch.object(
                    control,
                    "sync_playwright",
                    lambda: _FakePlaywrightCM(launches, events),
                ),
                mock.patch.object(control, "doctor", lambda _page: None),
                mock.patch.object(control, "capture", fake_capture),
            ):
                control.run()
        return launches, events

    def test_webkit_run_sets_longer_navigation_timeout_before_first_goto(self) -> None:
        launches, events = self._run_launch("webkit", {"E2E_CHROMIUM": None})
        self.assertEqual(launches, [("webkit", {})])
        goto_idx = next(i for i, ev in enumerate(events) if ev[0] == "goto")
        nav_timeouts = [ev[1] for ev in events[:goto_idx] if ev[0] == "set_default_navigation_timeout"]
        action_timeouts = [ev[1] for ev in events[:goto_idx] if ev[0] == "set_default_timeout"]
        self.assertEqual(action_timeouts, [5000])
        self.assertTrue(nav_timeouts and nav_timeouts[-1] >= 15000, f"events before goto: {events[:goto_idx]}")

    def test_chromium_engine_uses_e2e_chromium_env_var(self) -> None:
        launches, _ = self._run_launch("chromium", {"E2E_CHROMIUM": "/fake/chromium"})
        self.assertEqual(launches, [("chromium", {"executable_path": "/fake/chromium"})])

    def test_chrome_engine_keeps_chrome_channel(self) -> None:
        launches, _ = self._run_launch("chrome", {"E2E_CHROMIUM": "/fake/chromium"})
        self.assertEqual(launches, [("chromium", {"channel": "chrome"})])

    def test_run_serves_startup_snapshot_unaffected_by_later_edits(self) -> None:
        control = _load_control()
        launches: list[tuple[str, dict]] = []
        events: list[tuple] = []
        seen_html: list[str] = []
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            out = root / "out"
            out.mkdir()
            (root / "index.html").write_text("<!doctype html><title>v1</title>", encoding="utf-8")
            control.args = types.SimpleNamespace(
                command="launch",
                feature=None,
                engine="chromium",
                root=root,
                live=False,
            )
            control.out = out

            def edit_then_read(_page) -> None:
                (root / "index.html").write_text("<!doctype html><title>v2</title>", encoding="utf-8")
                goto_url = next(ev[1] for ev in events if ev[0] == "goto")
                from urllib.parse import unquote, urlsplit
                from urllib.request import url2pathname

                opened = Path(url2pathname(unquote(urlsplit(goto_url).path)))
                seen_html.append(opened.read_text(encoding="utf-8"))

            def fake_capture(_page, name: str) -> None:
                (out / f"{name}.png").write_bytes(b"png")

            with (
                mock.patch.object(control, "sync_playwright", lambda: _FakePlaywrightCM(launches, events)),
                mock.patch.object(control, "doctor", edit_then_read),
                mock.patch.object(control, "capture", fake_capture),
            ):
                control.run()
        self.assertEqual(seen_html, ["<!doctype html><title>v1</title>"])

    def test_sigterm_handler_closes_browser_and_logs_cleanup(self) -> None:
        import json
        import signal

        control = _load_control()
        launches: list[tuple[str, dict]] = []
        events: list[tuple] = []
        installed: dict[int, object] = {}
        previous = object()

        def fake_signal(sig, handler):
            installed[sig] = handler
            return previous

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            out = root / "out"
            out.mkdir()
            (root / "index.html").write_text("<!doctype html>", encoding="utf-8")
            control.args = types.SimpleNamespace(
                command="launch",
                feature=None,
                engine="chromium",
                root=root,
                live=False,
            )
            control.out = out

            def trigger_term(_page) -> None:
                handler = installed.get(signal.SIGTERM)
                self.assertTrue(callable(handler), "run() must install a SIGTERM handler")
                handler(signal.SIGTERM, None)

            with (
                mock.patch.object(signal, "signal", side_effect=fake_signal),
                mock.patch.object(control, "sync_playwright", lambda: _FakePlaywrightCM(launches, events)),
                mock.patch.object(control, "doctor", trigger_term),
                self.assertRaises(SystemExit) as caught,
            ):
                control.run()

            self.assertEqual(caught.exception.code, 128 + signal.SIGTERM)
            self.assertIn(("ctx.close",), events)
            self.assertIn(("browser.close",), events)
            self.assertIs(installed.get(signal.SIGTERM), previous)
            actions = [
                json.loads(line)["action"]
                for line in (out / "actions.jsonl").read_text(encoding="utf-8").splitlines()
            ]
            self.assertIn("cleanup", actions)


if __name__ == "__main__":
    unittest.main()
