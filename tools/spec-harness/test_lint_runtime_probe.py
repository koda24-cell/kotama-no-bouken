"""Pure readiness cases; no package installs or external execution."""
import importlib.util
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

PATH = Path(__file__).resolve().parents[1] / "lint/runtime_probe.py"
SPEC = importlib.util.spec_from_file_location("lint_runtime_probe", PATH)
probe = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(probe)


def versions():
    return dict(node="22.16.0", python="3.12.8", git="2.47.3",
                eslint="10.15.0", ruff="0.14.8", actionlint="1.7.7",
                hook_typescript="5.8.3")


class RuntimeProbeTests(unittest.TestCase):
    def test_matching_versions_are_not_execution(self):
        report = probe.classify(versions())
        self.assertEqual(report["formal_lint"], "ready_for_fixture")
        self.assertEqual(report["hook_cleanup"], "ready_for_fixture")
        self.assertEqual(report["actual_lint"], "not_checked")
        self.assertEqual(report["native_hook"], "not_checked")

    def test_missing_and_wrong_versions(self):
        for key, value in (("eslint", None), ("ruff", "0.1.0"),
                           ("actionlint", None), ("git", None),
                           ("node", "22.12.0"), ("python", "3.13.5")):
            with self.subTest(key=key):
                row = versions()
                row[key] = value
                self.assertEqual(probe.classify(row)["formal_lint"], "blocked_or_different_runtime")

    def test_hook_independent_from_lint(self):
        row = versions()
        row["hook_typescript"] = None
        report = probe.classify(row)
        self.assertEqual(report["formal_lint"], "ready_for_fixture")
        self.assertEqual(report["hook_syntax"], "ready_for_fixture")
        self.assertEqual(report["hook_cleanup"], "blocked_or_different_runtime")

    def test_missing_command_and_invalid_package(self):
        with patch.object(probe.subprocess, "run", side_effect=FileNotFoundError):
            self.assertIsNone(probe.version_command(["node", "--version"], r"v(.*)"))
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "package.json"
            self.assertIsNone(probe.package_version(path))
            path.write_text('{"version":"10.15.0"}', encoding="utf-8")
            self.assertEqual(probe.package_version(path), "10.15.0")
            path.write_text('{"version":"not-a-version"}', encoding="utf-8")
            self.assertIsNone(probe.package_version(path))


if __name__ == "__main__":
    unittest.main()
