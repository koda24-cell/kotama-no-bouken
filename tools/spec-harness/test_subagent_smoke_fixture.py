"""The intentional negative case must be observed, not turned into a passing test."""
import subprocess
import sys
import unittest
from pathlib import Path

FIXTURE = Path(__file__).with_name('subagent_smoke_fixture.py')

class SmokeFixtureTests(unittest.TestCase):
    def test_cases(self):
        for case, code, expected in [('pass', 0, 'OK'), ('fail', 1, 'KOTAMA_SYNTHETIC_FAILURE')]:
            with self.subTest(case=case):
                result = subprocess.run([sys.executable, '-B', str(FIXTURE), '--case', case], capture_output=True, text=True, timeout=15)
                self.assertEqual(result.returncode, code)
                self.assertIn('Ran 1 test', result.stderr)
                self.assertIn(expected, result.stderr)
                if case == 'fail':
                    self.assertIn('FAILED (failures=1)', result.stderr)
