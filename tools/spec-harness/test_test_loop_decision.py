import copy
import unittest
from test_loop_decision import decide


class TestLoopDecisionTests(unittest.TestCase):
    def setUp(self):
        self.args = dict(head="a"*40, base="b"*40, spec_hash="c"*64, plan_hash="d"*64,
                         case_ids=["UT-A", "UT-B"], attempt=1)
        self.report = dict(head="a"*40, base="b"*40, spec_sha256="c"*64, plan_sha256="d"*64",
                           attempt=1, cases=[dict(id=x, status="passed", category=None, evidence="fixture") for x in self.args["case_ids"]])

    def route(self):
        return decide(self.report, **self.args)["action"]

    def failure(self, index, category):
        self.report["cases"][index].update(status="failed", category=category)

    def test_pass(self):
        self.assertEqual(self.route(), "ready_for_review")

    def test_t_only(self):
        self.failure(0, "T")
        self.assertEqual(self.route(), "return_to_test_author")

    def test_mixed_failure_stops(self):
        self.failure(0, "T")
        for category in ("I", "E", "U"):
            with self.subTest(category=category):
                self.failure(1, category)
                self.assertEqual(self.route(), "stop_for_review")

    def test_no_reset_at_limit(self):
        self.failure(0, "T")
        self.args["attempt"] = self.report["attempt"] = 3
        self.assertEqual(self.route(), "exhausted")
        self.args["maximum"] = 4
        with self.assertRaises(ValueError):
            self.route()

    def test_stricter_limit(self):
        self.failure(0, "T")
        self.args["maximum"] = 1
        self.assertEqual(self.route(), "exhausted")

    def test_incomplete_stops(self):
        for status in ("not_checked", "blocked"):
            self.report["cases"][1].update(status=status, category=None)
            self.assertEqual(self.route(), "stop_for_review")

    def test_identity_mismatch(self):
        for key in ("head", "base", "spec_sha256", "plan_sha256", "attempt"):
            with self.subTest(key=key):
                saved = self.report[key]
                self.report[key] = "wrong"
                with self.assertRaises(ValueError):
                    self.route()
                self.report[key] = saved

    def test_invalid_coverage(self):
        original = copy.deepcopy(self.report)
        for cases in ([], original["cases"][:1], [original["cases"][0]]*2,
                      original["cases"] + [dict(id="UT-C",status="passed",category=None,evidence="fixture")]):
            self.report["cases"] = cases
            with self.assertRaises(ValueError):
                self.route()

    def test_missing_evidence_and_category(self):
        self.report["cases"][0]["evidence"] = ""
        with self.assertRaises(ValueError):
            self.route()
        self.report["cases"][0].update(evidence="fixture", status="failed", category=None)
        with self.assertRaises(ValueError):
            self.route()


if __name__ == "__main__":
    unittest.main()
