import copy
import hashlib
import json
import subprocess
import sys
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

    def test_cli_reason(self):
        tool = Path(__file__).with_name("context_record.py")
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            git = lambda *a: subprocess.run(["git", *a], cwd=root, check=True, capture_output=True)
            git("init", "-q"); git("config", "user.email", "t@example.invalid"); git("config", "user.name", "t")
            spec = root / "docs/specs/pilot/spec.json"
            spec.parent.mkdir(parents=True)
            spec.write_text(json.dumps(SPEC), encoding="utf-8")
            git("add", "."); git("commit", "-qm", "spec")
            head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
            value = record()
            value.update(head=head, spec_sha256=hashlib.sha256(spec.read_bytes()).hexdigest(),
                         objective="SECRET-OBJECTIVE")
            path = root.parent / (root.name + "-checkpoint.json")
            self.addCleanup(lambda: path.unlink(missing_ok=True))
            cases = ((value, 0, "PASS"), (dict(value, head="0" * 40), 1, "stale or invalid head"),
                     (dict(value, spec_sha256="0" * 64), 1, "stale or invalid specification"))
            for row, code, text in cases:
                path.write_text(json.dumps(row), encoding="utf-8")
                run = subprocess.run([sys.executable, "-B", str(tool), "--spec", str(spec), "--record", str(path)],
                                     cwd=root, capture_output=True, text=True, check=False)
                with self.subTest(text=text):
                    self.assertEqual(run.returncode, code)
                    self.assertIn(text, run.stdout + run.stderr)
                    self.assertNotIn("SECRET-OBJECTIVE", run.stdout + run.stderr)
                    self.assertNotIn(str(path), run.stdout + run.stderr)
            path.write_text("{not json", encoding="utf-8")
            run = subprocess.run([sys.executable, "-B", str(tool), "--spec", str(spec), "--record", str(path)],
                                 cwd=root, capture_output=True, text=True, check=False)
            self.assertEqual(run.returncode, 1)
            self.assertEqual(run.stderr.strip(), "BLOCKED: invalid checkpoint, stale state, or unavailable input")

    def test_reasons_are_code_literals(self):
        """CheckpointError text must never be built from checkpoint content."""
        import ast
        tree = ast.parse(Path(__file__).with_name("context_record.py").read_text(encoding="utf-8"))
        literal = lambda n: isinstance(n, ast.Constant) and isinstance(n.value, str)
        for node in ast.walk(tree):
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
                name, args = node.func.id, node.args
                if name == "require":
                    msg = args[1]
                    ok = literal(msg) or (isinstance(msg, ast.BinOp) and isinstance(msg.op, ast.Add)
                                          and literal(msg.left) and isinstance(msg.right, ast.Name)
                                          and msg.right.id == "field")
                    self.assertTrue(ok, ast.dump(msg))
                elif name in ("short", "string_list"):
                    self.assertTrue(literal(args[1]) or (isinstance(args[1], ast.Name) and args[1].id == "field"),
                                    ast.dump(args[1]))
            if isinstance(node, ast.For) and isinstance(node.target, ast.Name) and node.target.id == "field":
                self.assertIsInstance(node.iter, ast.Tuple)
                self.assertTrue(all(literal(e) for e in node.iter.elts))


if __name__ == "__main__":
    unittest.main()
