import copy
import unittest

from review_gate import classify

HEAD, BASE, DIGEST = "a" * 40, "b" * 40, "c" * 64


def record():
    return {"head": HEAD, "base": BASE, "spec_sha256": DIGEST, "reviews": [
        {"perspective": role, "status": "complete", "source": "fixture", "findings": []}
        for role in ("security", "correctness", "performance", "maintainability")]}


def finding(severity="high", confidence=90):
    return {"id": "R1", "severity": severity, "confidence": confidence,
            "location": "fixture:1", "impact": "fixture", "evidence": "fixture"}


class ReviewGateTests(unittest.TestCase):
    def check(self, row, expected, attempt=1, limit=3):
        actual = classify(row, HEAD, BASE, DIGEST, attempt, limit)
        self.assertEqual(actual["decision"], expected)
        self.assertIs(actual["approval"], False)

    def test_clean_and_warning(self):
        row = record()
        self.check(row, "review_passed")
        row["reviews"][0]["findings"] = [finding("medium", 90)]
        self.check(row, "warning")

    def test_serious_including_low_confidence(self):
        for severity in ("critical", "high"):
            for confidence in (20, 79, 80, 100):
                row = record()
                row["reviews"][0]["findings"] = [finding(severity, confidence)]
                self.check(row, "retry")
                self.check(row, "exhausted", 3)
                self.check(row, "exhausted", 1, 1)

    def test_incomplete_and_blocked(self):
        row = record()
        row["reviews"][2]["status"] = "not_checked"
        self.check(row, "await_review")
        row["reviews"][2]["status"] = "blocked"
        self.check(row, "blocked")

    def test_stale_and_invalid(self):
        for key in ("head", "base", "spec_sha256"):
            row = record()
            row[key] = "stale"
            self.check(row, "blocked")
        row = record()
        row["reviews"].pop()
        self.check(row, "blocked")
        row = record()
        row["reviews"][1] = copy.deepcopy(row["reviews"][0])
        self.check(row, "blocked")
        row = record()
        row["reviews"][0]["findings"] = [finding(confidence=True)]
        self.check(row, "blocked")
        row = record()
        row["reviews"][0]["findings"] = [finding(), finding()]
        self.check(row, "blocked")
        self.check(record(), "blocked", 4)
        self.check(record(), "blocked", 1, 4)


if __name__ == "__main__":
    unittest.main()
