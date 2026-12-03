import copy
import json
import tempfile
import unittest
from pathlib import Path

from context_record import MAX_BYTES, read_record, validate_record

HEAD = "a" * 40
DIGEST = "b" * 64
SPEC = dict(version=1, id="PILOT-001", domain="harness", goal="goal", rationale="why",
            non_goals="none", risk="risk", rollback="revert", scope=["docs/example.md"],
            requirements=[dict(id="PILOT-001-001", acceptance="check", check="human-review",
                               test_ref="docs/example.md")])


def record():
    return dict(version=1, head=HEAD, spec_sha256=DIGEST, requirement_ids=["PILOT-001-001"],
                objective="Improve UI", preserve=["layout"], proposals=["test padding"],
                unresolved=[], max_attempts=3, attempts=[])


def attempt(hypothesis="padding", result="ready_for_review", next_hypothesis=""):
    return dict(hypothesis=hypothesis, action="inspect", observation="observed",
                evidence="test-run-123", result=result, next_hypothesis=next_hypothesis)


class ContextRecordTests(unittest.TestCase):
    def check(self, value):
        return validate_record(value, SPEC, HEAD, DIGEST)

    def test_valid_start_and_retry(self):
        value = record()
        self.check(value)
        value["attempts"] = [attempt(result="retry", next_hypothesis="viewport"),
                             attempt("viewport")]
        self.check(value)

    def test_invalid_identity_and_fields(self):
        for field, bad in [("head", "c" * 40), ("spec_sha256", "c" * 64),
                           ("requirement_ids", ["OTHER-001"]), ("max_attempts", 4),
                           ("max_attempts", True), ("objective", "x" * 801),
                           ("preserve", ["x"] * 13)]:
            with self.subTest(field=field):
                value = record()
                value[field] = bad
                with self.assertRaises(ValueError):
                    self.check(value)
        value = record()
        value["approved"] = True
        with self.assertRaises(ValueError):
            self.check(value)

    def test_invalid_attempts(self):
        cases = [
            [dict(attempt(), evidence="")],
            [attempt(result="blocked"), attempt("new")],
            [attempt(result="retry", next_hypothesis=" PADDING ")],
            [attempt(result="retry", next_hypothesis="viewport"), attempt("other")],
            [attempt(result="retry", next_hypothesis="viewport"),
             attempt("viewport", "retry", "grid"), attempt("grid", "retry", "font")],
            [attempt(), attempt("a"), attempt("b"), attempt("c")],
        ]
        for rows in cases:
            with self.subTest(rows=rows):
                value = record()
                value["attempts"] = copy.deepcopy(rows)
                with self.assertRaises(ValueError):
                    self.check(value)

    def test_byte_budget(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "checkpoint.json"
            path.write_text(json.dumps(record()), encoding="utf-8")
            self.check(read_record(path))
            path.write_bytes(b"x" * (MAX_BYTES + 1))
            with self.assertRaises(ValueError):
                read_record(path)


if __name__ == "__main__":
    unittest.main()
