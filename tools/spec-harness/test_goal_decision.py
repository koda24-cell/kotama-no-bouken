import copy
import unittest

from check_registry import select
from goal_decision import decide

HEAD = "a" * 40
BASE = "b" * 40
DIGEST = "c" * 64


class GoalDecisionTests(unittest.TestCase):
    def setUp(self):
        self.spec = {
            "version": 1, "id": "TEST-GOAL", "domain": "harness",
            **{k: "fixture" for k in ("goal", "rationale", "non_goals", "risk", "rollback")},
            "scope": ["tools/example.py"],
            "requirements": [{"id": "TEST-GOAL-001", "acceptance": "fixture",
                              "check": "harness-tests", "test_ref": "fixture"}],
        }
        self.report = {"format": 2, "head": HEAD, "base": BASE, "spec": "TEST-GOAL",
                       "spec_sha256": DIGEST, "checks": select(self.spec)}
        self.report["checks"][0]["status"] = "passed"

    def review(self, status):
        return {"head": HEAD, "base": BASE, "spec_sha256": DIGEST,
                "status": status, "source": "fixture independent review"}

    def verdict(self, **kw):
        opts = dict(attempt=1, limit=3, review=self.review("passed"))
        opts.update(kw)
        return decide(self.spec, self.report, HEAD, BASE, DIGEST, **opts)

    def test_review_required(self):
        self.assertEqual(self.verdict(review=None), "await_reviewer")
        self.assertEqual(self.verdict(), "ready_for_review")

    def test_retry_and_cap(self):
        self.report["checks"][0]["status"] = "failed"
        self.assertEqual(self.verdict(), "blocked")
        self.assertEqual(self.verdict(retryable=True), "retry")
        self.assertEqual(self.verdict(attempt=3, retryable=True), "exhausted")
        self.assertEqual(self.verdict(limit=4), "blocked")

    def test_independent_rejection(self):
        self.assertEqual(self.verdict(review=self.review("failed"), retryable=True), "retry")
        self.assertEqual(self.verdict(review=self.review("blocked")), "blocked")
        self.assertEqual(self.verdict(stop=True), "blocked")

    def test_stale_or_invalid_review(self):
        for field, value in (("head", BASE), ("base", HEAD),
                             ("spec_sha256", "d"*64), ("source", ""),
                             ("status", "unknown"), ("status", [])):
            record = self.review("passed")
            record[field] = value
            self.assertEqual(self.verdict(review=record), "blocked")
        record = self.review("passed")
        del record["source"]
        self.assertEqual(self.verdict(review=record), "blocked")
        self.assertEqual(self.verdict(review="passed"), "blocked")

    def test_stale_or_changed_plan(self):
        for k, value in (("head", BASE), ("base", HEAD), ("spec_sha256", "d"*64)):
            original = copy.deepcopy(self.report)
            self.report[k] = value
            self.assertEqual(self.verdict(), "blocked")
            self.report = original
        self.report["checks"][0]["requirements"] = []
        self.assertEqual(self.verdict(), "blocked")

    def test_incomplete_or_invalid_local(self):
        for status in ("not_checked", "running", "blocked", "unknown", []):
            self.report["checks"][0]["status"] = status
            self.assertEqual(self.verdict(retryable=True), "blocked")
        self.report["checks"] = []
        self.assertEqual(self.verdict(), "blocked")

    def test_external_never_self_approved(self):
        self.spec["requirements"].append({"id": "TEST-GOAL-002", "acceptance": "fixture",
                                         "check": "human-review", "test_ref": "fixture"})
        self.report["checks"] = select(self.spec)
        self.report["checks"][0]["status"] = "passed"
        self.assertEqual(self.verdict(), "await_external")
        self.report["checks"][1]["status"] = "passed"
        self.assertEqual(self.verdict(), "blocked")


if __name__ == "__main__":
    unittest.main()
