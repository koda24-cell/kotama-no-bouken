import copy
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from execution_policy import bounded, child_env, identity, report_lock, atomic_save
from runner import plan
from check_registry import describe
from test_harness import SPEC

class ExecutionPolicyTests(unittest.TestCase):
    def test_allowlist(self):
        env = child_env({'PATH':'path','GH_TOKEN':'secret','GEMINI_API_KEY':'secret','PYTHONPATH':'bad','AWS_SECRET_ACCESS_KEY':'secret'})
        self.assertEqual(env['PATH'],'path')
        self.assertEqual(env['PYTHONHASHSEED'],'0')
        self.assertFalse(set(env) & {'GH_TOKEN','GEMINI_API_KEY','PYTHONPATH','AWS_SECRET_ACCESS_KEY'})
    def test_actual_child_no_secret(self):
        with patch.dict(os.environ, {'GH_TOKEN':'secret-fixture', 'GEMINI_API_KEY':'secret-fixture'}):
            out = bounded([sys.executable, '-c', 'import os; print(int("GH_TOKEN" in os.environ or "GEMINI_API_KEY" in os.environ))'], 10, capture=True)
        self.assertEqual(out, '0')
    def test_timeout(self):
        with self.assertRaises(subprocess.TimeoutExpired):
            bounded([sys.executable, '-c', 'import time; time.sleep(5)'], 0.1)
    def test_fingerprint(self):
        report = dict(format=2, spec='TEST', head='a', base='b', spec_sha256='c', checks=plan(SPEC))
        adapters = describe(['harness-tests'])
        env = {'python':'3.12','git':'2'}
        value = identity(report, adapters, env)
        self.assertEqual(value, identity(copy.deepcopy(report), copy.deepcopy(adapters), {'git':'2','python':'3.12'}))
        for changed in (dict(report, head='new'), dict(report, base='new'), dict(report, spec_sha256='new')):
            self.assertNotEqual(value, identity(changed, adapters, env))
        self.assertNotEqual(value, identity(report, adapters, dict(env, python='3.13')))
        updated = copy.deepcopy(adapters)
        updated[0]['version'] += 1
        self.assertNotEqual(value, identity(report, updated, env))
    def test_lock_and_atomic_save(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / 'report.json'
            with report_lock(p):
                with self.assertRaises(ValueError):
                    with report_lock(p):
                        pass
                atomic_save(p, {'ok':True})
            self.assertEqual(json.loads(p.read_text()), {'ok':True})
            self.assertFalse(p.with_name(p.name+'.lock').exists())

class RealRunnerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / 'repo'
        self.root.mkdir()
        self.tools = self.root / 'tools/spec-harness'
        self.tools.mkdir(parents=True)
        for name in ('harness.py','runner.py','check_registry.py','execution_policy.py'):
            shutil.copyfile(Path(__file__).with_name(name), self.tools / name)
        self.spec = self.root / 'spec.json'
        self.spec.write_text(json.dumps(SPEC))
        self.fixture = self.tools / 'test_fixture.py'
        self.fixture.write_text('import unittest\nclass Fixture(unittest.TestCase):\n    def test_ok(self): self.assertTrue(True)\n')
        self.report = self.root.parent / 'report.json'
        self.git('init','-q')
        self.git('config','user.name','Fixture')
        self.git('config','user.email','fixture@example.invalid')
        self.commit()
    def git(self, *args):
        return subprocess.check_output(['git',*args], cwd=self.root, text=True).strip()
    def commit(self):
        self.git('add','-A')
        self.git('commit','-qm','fixture')
    def run_cli(self, *args):
        return subprocess.run([sys.executable,'-B','tools/spec-harness/runner.py','run','--spec','spec.json','--report',str(self.report),*args], cwd=self.root, text=True, capture_output=True, timeout=30)
    def test_real_execution_and_resume(self):
        first = self.run_cli()
        self.assertEqual(first.returncode,0,first.stderr)
        report = json.loads(self.report.read_text())
        self.assertEqual(report['checks'][0]['status'],'passed')
        self.assertEqual(self.run_cli('--resume').returncode,0)
        resumed = json.loads(self.report.read_text())
        self.assertTrue(resumed['checks'][0]['resumed_local_only'])
        self.assertEqual(report['execution_fingerprint'],resumed['execution_fingerprint'])
        self.fixture.write_text(self.fixture.read_text() + '\n# changed\n')
        self.commit()
        self.assertEqual(self.run_cli('--resume').returncode,1)
    def test_preconditions_exit_1(self):
        (self.root / 'dirty.txt').write_text('x')
        dirty = self.run_cli()
        self.assertEqual(dirty.returncode, 1, dirty.stderr)
        self.assertIn('BLOCKED', dirty.stderr)
        self.assertFalse(self.report.exists())
        (self.root / 'dirty.txt').unlink()
        inside = subprocess.run([sys.executable,'-B','tools/spec-harness/runner.py','run','--spec','spec.json','--report','inside.json'],
                                cwd=self.root, text=True, capture_output=True, timeout=30)
        self.assertEqual(inside.returncode, 1, inside.stderr)
        missing = subprocess.run([sys.executable,'-B','tools/spec-harness/runner.py','run','--spec','spec.json'],
                                 cwd=self.root, text=True, capture_output=True, timeout=30)
        self.assertEqual(missing.returncode, 1, missing.stderr)
        usage = subprocess.run([sys.executable,'-B','tools/spec-harness/runner.py','run'],
                               cwd=self.root, text=True, capture_output=True, timeout=30)
        self.assertEqual(usage.returncode, 1, usage.stderr)
        self.assertEqual(self.run_cli().returncode, 0)
    def test_real_failure_stops(self):
        self.spec.write_text(json.dumps(dict(SPEC, domain='3d')))
        self.fixture.write_text('import unittest\nclass Fixture(unittest.TestCase):\n    def test_bad(self): self.assertTrue(False)\n')
        self.commit()
        result = self.run_cli()
        self.assertEqual(result.returncode,1,result.stderr)
        report=json.loads(self.report.read_text())
        self.assertEqual([r['status'] for r in report['checks']],['failed','not_checked','not_checked'])
