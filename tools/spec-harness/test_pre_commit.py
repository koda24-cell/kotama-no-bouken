import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from test_harness import SPEC

class StagedHookTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.git('init', '-q')
        self.git('config', 'user.email', 'fixture@example.invalid')
        self.git('config', 'user.name', 'Fixture')
        for name in ('harness.py', 'pre_commit.py'):
            shutil.copyfile(Path(__file__).with_name(name), self.root / name)
        self.git('add', '-A')
        self.git('commit', '-qm', 'base')
        self.base = self.git('rev-parse', 'HEAD')
        self.git('checkout', '-qb', 'spec/hook-test')
        self.path = self.root / 'docs/specs/hook/spec.json'
        self.path.parent.mkdir(parents=True)
    def git(self, *args):
        return subprocess.check_output(['git', *args], cwd=self.root, text=True).strip()
    def hook(self):
        return subprocess.run([sys.executable, '-B', 'pre_commit.py', '--base', self.base], cwd=self.root, capture_output=True, text=True)
    def test_staged_spec_not_unstaged(self):
        self.path.write_text(json.dumps(SPEC), encoding='utf-8')
        self.git('add', 'docs')
        self.path.write_text('{}', encoding='utf-8')
        self.assertEqual(self.hook().returncode, 0)
    def test_first_mixed_then_outside(self):
        self.path.write_text(json.dumps(SPEC), encoding='utf-8')
        self.git('add', 'docs')
        (self.root / 'outside.txt').write_text('bad')
        self.git('add', 'outside.txt')
        self.assertNotEqual(self.hook().returncode, 0)
        self.git('reset', '-q', 'HEAD', '--', 'outside.txt')
        self.assertEqual(self.hook().returncode, 0)
        self.git('commit', '-qm', 'spec')
        self.git('add', 'outside.txt')
        self.assertNotEqual(self.hook().returncode, 0)
    def test_missing_and_legacy(self):
        self.assertNotEqual(self.hook().returncode, 0)
        self.git('checkout', '-qb', 'feature/legacy')
        self.assertEqual(self.hook().returncode, 0)
