import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from test_harness import SPEC

class LifecycleTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.git('init', '-q')
        self.git('config', 'user.email', 'fixture@example.invalid')
        self.git('config', 'user.name', 'Fixture')
        for file in ('harness.py', 'task_lifecycle.py'):
            shutil.copyfile(Path(__file__).with_name(file), self.root / file)
        self.commit('base')
        self.base = self.git('rev-parse', 'HEAD')
        self.path = self.root / 'docs/specs/lifecycle/spec.json'
        self.path.parent.mkdir(parents=True)
        self.write_spec(SPEC)
        self.commit('spec only')
    def git(self, *args):
        return subprocess.check_output(['git', *args], cwd=self.root, text=True).strip()
    def commit(self, message):
        self.git('add', '-A')
        self.git('commit', '-qm', message)
    def write_spec(self, spec):
        self.path.write_text(json.dumps(spec), encoding='utf-8')
    def run_gate(self):
        return subprocess.run([sys.executable, '-B', 'task_lifecycle.py', '--base', self.base], cwd=self.root, capture_output=True, text=True)
    def implementation(self):
        (self.root / 'harness').mkdir(exist_ok=True)
        (self.root / 'harness/valid.txt').write_text('ok')
    def test_next_stage(self):
        self.assertEqual(json.loads(self.run_gate().stdout)['stage'], 'implementation_pending')
        self.implementation()
        self.commit('implementation')
        report = json.loads(self.run_gate().stdout)
        self.assertEqual(report['stage'], 'ci_pending')
        self.assertFalse(report['merge_authorized'])
    def test_transient_scope_violation(self):
        (self.root / 'outside.txt').write_text('bad')
        self.commit('outside')
        (self.root / 'outside.txt').unlink()
        self.commit('revert outside')
        self.assertNotEqual(self.run_gate().returncode, 0)
    def test_later_expansion_cannot_retroactively_approve(self):
        (self.root / 'outside.txt').write_text('bad')
        self.commit('outside')
        self.write_spec(dict(SPEC, scope=['harness/*', 'outside.txt'], revision_reason='new scope'))
        self.commit('later revision')
        self.assertNotEqual(self.run_gate().returncode, 0)
    def test_revision_then_implementation(self):
        self.write_spec(dict(SPEC, scope=['harness/*', 'new.txt'], revision_reason='new output'))
        self.commit('revision')
        (self.root / 'new.txt').write_text('new')
        self.commit('implementation')
        report = json.loads(self.run_gate().stdout)
        self.assertEqual(report['revisions'][-1]['kind'], 'revision_requires_review')
    def test_revision_mixed_with_code(self):
        self.write_spec(dict(SPEC, revision_reason='mixed'))
        self.implementation()
        self.commit('mixed')
        self.assertNotEqual(self.run_gate().returncode, 0)
    def test_revision_without_reason(self):
        self.write_spec(dict(SPEC, goal='changed'))
        self.commit('no reason')
        self.assertNotEqual(self.run_gate().returncode, 0)
    def test_spec_removed(self):
        self.path.unlink()
        self.commit('delete spec')
        self.assertNotEqual(self.run_gate().returncode, 0)
    def test_merge_rejected(self):
        self.git('checkout', '-qb', 'side')
        self.implementation()
        self.commit('side implementation')
        self.git('checkout', '-q', '-')
        self.git('merge', '--no-ff', 'side', '-m', 'merge side')
        self.assertNotEqual(self.run_gate().returncode, 0)
