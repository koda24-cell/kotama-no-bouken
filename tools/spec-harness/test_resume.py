import copy
import json
import tempfile
import unittest
from pathlib import Path
from runner import plan, qa_status, resume
from test_harness import SPEC

class ResumeTests(unittest.TestCase):
    def report(self):
        return dict(format=2, execution_fingerprint='fingerprint', spec='TEST-1', head='a', base='b', spec_sha256='c', checks=plan(dict(SPEC, domain='3d')))
    def test_resume_only_local_pass(self):
        previous = self.report()
        for item in previous['checks']:
            item['status'] = 'passed'
        new = resume(self.report(), previous)
        self.assertEqual([r['status'] for r in new['checks']], ['passed', 'not_checked', 'not_checked'])
        self.assertTrue(new['checks'][0]['resumed_local_only'])
    def test_resume_mismatch(self):
        for key in ('head', 'base', 'spec_sha256', 'format', 'execution_fingerprint'):
            previous = self.report()
            previous[key] = 'different'
            with self.assertRaises(ValueError):
                resume(self.report(), previous)
        previous = self.report()
        previous['checks'][0]['requirements'] = ['other']
        with self.assertRaises(ValueError):
            resume(self.report(), previous)
    def test_resume_failed_or_interrupted(self):
        for status in ('failed', 'blocked', 'running', 'not_checked'):
            previous = self.report()
            previous['checks'][0]['status'] = status
            self.assertEqual(resume(self.report(), previous)['checks'][0]['status'], 'not_checked')
    def test_qa_partial_not_passed(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'qa.json'
            for rows, expected in [([], 'not_checked'), ([{'status':'passed'}], 'passed'), ([{'status':'passed','integrity':'not_checked_size_limit'}], 'not_checked'), ([{'status':'not_checked'}], 'not_checked'), ([{'status':'failed'}], 'failed')]:
                path.write_text(json.dumps({'files':rows}))
                self.assertEqual(qa_status(path), expected)

    def test_old_checkpoint_without_fingerprint_blocks(self):
        previous = self.report()
        del previous['execution_fingerprint']
        with self.assertRaises(ValueError):
            resume(self.report(), previous)
