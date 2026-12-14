import unittest
from unittest.mock import patch
import subprocess

from ci_focus_plan import TARGET, classify, plan


class FocusPlanTests(unittest.TestCase):
    def test_exact_single_modification(self):
        self.assertEqual(classify(b"M\0" + TARGET + b"\0"), "focused_browser")

    def test_fail_closed(self):
        for diff in (b"", b"A\0" + TARGET + b"\0", b"D\0" + TARGET + b"\0",
                     b"R100\0old\0" + TARGET + b"\0", b"M\0script.js\0",
                     b"M\0" + TARGET + b"\0M\0script.js\0",
                     b"M\0" + TARGET, b"T\0" + TARGET + b"\0"):
            with self.subTest(diff=diff):
                self.assertEqual(classify(diff), "full_pr_required")

    def test_invalid_refs(self):
        self.assertEqual(plan("0"*40, "a"*40), "full_pr_required")
        self.assertEqual(plan("--help", "a"*40), "full_pr_required")

    @patch("ci_focus_plan.subprocess.run")
    @patch("ci_focus_plan.subprocess.check_output")
    def test_ancestor_and_diff(self, diff, ancestor):
        diff.return_value = b"M\0" + TARGET + b"\0"
        self.assertEqual(plan("a"*40, "b"*40), "focused_browser")
        ancestor.side_effect = subprocess.CalledProcessError(1, "git")
        self.assertEqual(plan("a"*40, "b"*40), "full_pr_required")

    @patch("ci_focus_plan.subprocess.run")
    @patch("ci_focus_plan.subprocess.check_output")
    def test_diff_failure(self, diff, ancestor):
        diff.side_effect = subprocess.TimeoutExpired("git", 30)
        self.assertEqual(plan("a"*40, "b"*40), "full_pr_required")


if __name__ == "__main__":
    unittest.main()
