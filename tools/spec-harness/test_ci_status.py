import copy
import unittest
from ci_status import check_group, collect, next_stage, WORKFLOWS

REPO = 'example/game'
SHA = 'a' * 40
BASE = 'b' * 40
PR = {'number': 5, 'state': 'open', 'head': {'sha': SHA, 'ref': 'spec/test', 'repo': {'full_name': REPO}}, 'base': {'sha': BASE, 'repo': {'full_name': REPO}}}
RUN = {'id': 42, 'event': 'pull_request', 'path': WORKFLOWS['harness-tests'][0], 'head_sha': SHA, 'head_branch': 'spec/test', 'repository': {'full_name': REPO}, 'head_repository': {'full_name': REPO}, 'pull_requests': [{'number': 5, 'head': {'sha': SHA}, 'base': {'sha': BASE}}], 'status': 'completed', 'conclusion': 'success', 'run_attempt': 2, 'run_number': 7}
JOB = {'name': 'spec-gate', 'run_id': 42, 'run_attempt': 2, 'conclusion': 'success', 'steps': [{'name': s, 'conclusion': 'success'} for s in WORKFLOWS['harness-tests'][2]]}

class FakeAPI:
    repo = REPO
    def __init__(self):
        self.pr = copy.deepcopy(PR)
        self.run = copy.deepcopy(RUN)
        self.job = copy.deepcopy(JOB)
        self.calls = 0
        self.move = False
    def get(self, path, query=None):
        if path == 'pulls/5':
            self.calls += 1
            if self.move and self.calls == 2:
                self.pr['head']['sha'] = 'c' * 40
            return copy.deepcopy(self.pr)
        if path == 'actions/runs':
            return {'total_count': 1, 'workflow_runs': [copy.deepcopy(self.run)]}
        if path == 'actions/runs/42':
            return copy.deepcopy(self.run)
        if path == 'actions/runs/42/attempts/2/jobs':
            return {'total_count': 1, 'jobs': [copy.deepcopy(self.job)]}
        raise ValueError(path)

class CIStatusTests(unittest.TestCase):
    def check(self, run=RUN, job=JOB):
        return check_group(run, [job], PR, REPO, 'harness-tests')['status']
    def test_verified(self):
        self.assertEqual(self.check(), 'verified_ci')
        report = collect(FakeAPI(), 5, ['harness-tests'])
        self.assertEqual(report['stage'], 'review_requirements_and_approval')
        self.assertFalse(report['merge_authorized'])
    def test_no_pr_binding(self):
        self.assertEqual(self.check(dict(RUN, pull_requests=[])), 'head_verified_only')
        self.assertEqual(next_stage([{'status': 'head_verified_only'}]), 'review_pr_binding')
    def test_stale_head_base_other_pr(self):
        self.assertEqual(self.check(dict(RUN, head_sha='c' * 40)), 'blocked')
        for assoc in ({'number': 5, 'head': {'sha': SHA}, 'base': {'sha': 'c' * 40}}, {'number': 6, 'head': {'sha': SHA}, 'base': {'sha': BASE}}):
            self.assertEqual(self.check(dict(RUN, pull_requests=[assoc])), 'blocked')
    def test_wrong_repo_path_event(self):
        for key, val in [('repository', {'full_name': 'other/game'}), ('path', 'other.yml'), ('event', 'push')]:
            self.assertEqual(self.check(dict(RUN, **{key: val})), 'blocked')
    def test_skipped_or_wrong_attempt(self):
        self.assertEqual(self.check(job=dict(JOB, run_attempt=1)), 'not_checked')
        job = copy.deepcopy(JOB)
        job['steps'][0]['conclusion'] = 'skipped'
        self.assertEqual(self.check(job=job), 'not_checked')
    def test_pending_and_failed(self):
        self.assertEqual(self.check(dict(RUN, status='in_progress')), 'pending')
        self.assertEqual(self.check(dict(RUN, conclusion='failure')), 'failed')
    def test_external_pending(self):
        report = collect(FakeAPI(), 5, ['harness-tests', 'human-review', 'domain-qa'])
        self.assertEqual(report['stage'], 'verification_pending')
        self.assertEqual(report['approval'], 'not_checked')
    def test_pr_moved_during_collection(self):
        api = FakeAPI()
        api.move = True
        with self.assertRaises(ValueError):
            collect(api, 5, ['harness-tests'])
