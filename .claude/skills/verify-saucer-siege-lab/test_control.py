"""Unit tests for Saucer Siege Lab's browser engine selection."""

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
    for name in ("Browser", "Page", "expect", "sync_playwright"):
        setattr(fake_sync, name, object)
    fake_pw_mod.sync_api = fake_sync  # type: ignore[attr-defined]
    spec = importlib.util.spec_from_file_location("saucer_siege_lab_control", CONTROL_PATH)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    with mock.patch.dict(
        sys.modules,
        {"playwright": fake_pw_mod, "playwright.sync_api": fake_sync},
    ):
        spec.loader.exec_module(module)
    return module


class _FakeSession:
    def send(self, _method: str) -> dict:
        return {"processInfo": []}


class _FakeBrowser:
    version = "test-browser"

    def new_browser_cdp_session(self) -> _FakeSession:
        return _FakeSession()

    def close(self) -> None:
        pass

    def is_connected(self) -> bool:
        return False


class _FakeLauncher:
    def __init__(self, launches: list[dict]) -> None:
        self._launches = launches

    def launch(self, **kwargs) -> _FakeBrowser:
        self._launches.append(kwargs)
        return _FakeBrowser()


class _FakePlaywrightCM:
    def __init__(self, launches: list[dict]) -> None:
        self.chromium = _FakeLauncher(launches)

    def __enter__(self):
        return self

    def __exit__(self, *_exc) -> None:
        pass


class LabControlEngineTests(unittest.TestCase):
    def _run_launch(self, engine: str, env_patch: dict[str, str | None]) -> list[dict]:
        control = _load_control()
        launches: list[dict] = []
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            out = root / "out"
            out.mkdir()
            control.args = types.SimpleNamespace(
                command="launch",
                features=[],
                engine=engine,
                root=root,
                live=False,
            )
            control.root = root
            control.out = out
            control.errors = []
            control.external = []
            control.contexts = []
            clean_env = {k: v for k, v in os.environ.items() if k not in env_patch}
            clean_env.update({k: v for k, v in env_patch.items() if v is not None})
            with (
                mock.patch.dict(os.environ, clean_env, clear=True),
                mock.patch.object(control, "sync_playwright", lambda: _FakePlaywrightCM(launches)),
                mock.patch.object(control, "open_page", lambda *_a, **_kw: object()),
                mock.patch.object(control, "capture", lambda *_a, **_kw: None),
            ):
                control.main()
        return launches

    def test_parser_accepts_engine_option(self) -> None:
        control = _load_control()
        parser = control.build_parser()
        self.assertEqual(parser.parse_args(["launch"]).engine, "chrome")
        self.assertEqual(parser.parse_args(["launch", "--engine", "chromium"]).engine, "chromium")

    def test_chromium_engine_uses_e2e_chromium_env_var(self) -> None:
        launches = self._run_launch("chromium", {"E2E_CHROMIUM": "/fake/chromium"})
        self.assertEqual(launches, [{"executable_path": "/fake/chromium"}])

    def test_chrome_engine_keeps_chrome_channel(self) -> None:
        launches = self._run_launch("chrome", {"E2E_CHROMIUM": "/fake/chromium"})
        self.assertEqual(launches, [{"channel": "chrome"}])


if __name__ == "__main__":
    unittest.main()
