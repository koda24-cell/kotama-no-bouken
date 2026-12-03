"""Existing harness test discovery: run native hook fixtures without AI."""
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TEST = ROOT / "tools/hooks/test-post-edit.cjs"


class PostEditHookTests(unittest.TestCase):
    def test_core(self):
        self.assertIsNotNone(shutil.which("node"), "Node is required for hook tests")
        subprocess.run(["node", str(TEST)], cwd=ROOT, check=True, timeout=60)

    def test_parser(self):
        probe = subprocess.run(
            ["node", "-e", "require('./tools/hooks/post-edit.cjs').loadParser()"],
            cwd=ROOT, capture_output=True, timeout=10,
        )
        if probe.returncode:
            self.skipTest("Pinned debug parser not installed; AST cleanup NOT verified")
        subprocess.run(["node", str(TEST), "--parser"], cwd=ROOT, check=True, timeout=60)
