import json
import hashlib
import subprocess
import tempfile
import sys
import unittest
from pathlib import Path

from context_plan import COMMON, DOMAINS, plan

SPEC = "docs/specs/pilot/spec.json"


class ContextPlanTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.git("init", "-q")
        self.git("config", "user.email", "test@example.invalid")
        self.git("config", "user.name", "test")
        for p in (*COMMON, *DOMAINS["harness"]):
            self.write(p, "required " * 50)
        spec = dict(version=1, id="PILOT-001", domain="harness", goal="goal",
                    rationale="why", non_goals="none", risk="risk", rollback="revert",
                    scope=["docs/example.md"],
                    requirements=[dict(id="PILOT-001-001", acceptance="check",
                                       check="human-review", test_ref="docs/example.md")])
        self.write(SPEC, json.dumps(spec))
        self.write("docs/small.md", "optional")
        self.write("docs/large.md", "x" * 12000)
        self.git("add", ".")
        self.git("commit", "-qm", "fixture")

    def git(self, *args):
        return subprocess.check_output(["git", "-C", str(self.root), *args])

    def write(self, p, value):
        target = self.root / p
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(value, encoding="utf-8")

    def test_selection_dedup_and_defer(self):
        result = plan(self.root, SPEC, ["docs/small.md", "docs/small.md",
                      "docs/large.md", COMMON[0]], 8000)
        self.assertEqual(result["status"], "ready")
        self.assertEqual(result["head"], self.git("rev-parse", "HEAD").decode().strip())
        self.assertIn(DOMAINS["harness"][0], [r["path"] for r in result["required"]])
        self.assertEqual([r["path"] for r in result["optional_selected"]], ["docs/small.md"])
        self.assertEqual([r["path"] for r in result["optional_deferred"]], ["docs/large.md"])
        self.assertTrue(all(set(r) == {"path", "blob_sha", "bytes"} for r in result["required"]))

    def test_required_budget_not_truncated(self):
        result = plan(self.root, SPEC, budget=1024)
        self.assertEqual(result["status"], "blocked")
        self.assertEqual(len(result["required"]), len(COMMON) + 1 + len(DOMAINS["harness"]))
        self.assertGreater(result["required_bytes"], 1024)

    def test_invalid_and_missing_paths(self):
        for p in ("../secret.md", "docs/../secret.md", "docs/missing.md", "docs/*.md"):
            with self.subTest(p=p), self.assertRaises(ValueError):
                plan(self.root, SPEC, [p])
        with self.assertRaises(ValueError):
            plan(self.root, "AGENTS.md")
        with self.assertRaises(ValueError):
            plan(self.root, SPEC, budget=True)

    def test_uncommitted_spec_rejected(self):
        self.write(SPEC, "{}")
        with self.assertRaises(ValueError):
            plan(self.root, SPEC)

    def test_dirty_optional_uses_commit(self):
        self.write("docs/small.md", "changed locally")
        result = plan(self.root, SPEC, ["docs/small.md"])
        self.assertEqual(result["optional_selected"][0]["bytes"], len("optional"))

    def test_resume_and_terminal_state(self):
        path = self.root / "checkpoint.json"
        row = dict(version=1, head=self.git("rev-parse", "HEAD").decode().strip(),
                   spec_sha256=hashlib.sha256((self.root / SPEC).read_bytes()).hexdigest(),
                   requirement_ids=["PILOT-001-001"], objective="goal", preserve=["layout"],
                   proposals=["not approved"], unresolved=["check"], max_attempts=3,
                   attempts=[dict(hypothesis="A", action="inspect", observation="blocked",
                                  evidence="run-1", result="blocked", next_hypothesis="")])
        path.write_text(json.dumps(row), encoding="utf-8")
        result = plan(self.root, SPEC, checkpoint=path)
        self.assertEqual(result["resume"]["stage"], "stop")
        self.assertEqual(result["resume"]["unresolved_count"], 1)
        self.assertNotIn("not approved", json.dumps(result))
        row["head"] = "0" * 40
        path.write_text(json.dumps(row), encoding="utf-8")
        with self.assertRaises(ValueError):
            plan(self.root, SPEC, checkpoint=path)

    def test_cli_reason_without_record_content(self):
        path = self.root / "checkpoint.json"
        secret = "do-not-echo-SECRET-objective"
        row = dict(version=1, head="0" * 40,
                   spec_sha256=hashlib.sha256((self.root / SPEC).read_bytes()).hexdigest(),
                   requirement_ids=["PILOT-001-001"], objective=secret, preserve=["layout"],
                   proposals=[], unresolved=[], max_attempts=3, attempts=[])
        path.write_text(json.dumps(row), encoding="utf-8")
        tool = Path(__file__).with_name("context_plan.py")
        run = subprocess.run([sys.executable, "-B", str(tool), "--spec", SPEC, "--checkpoint", str(path)],
                             cwd=self.root, capture_output=True, text=True, check=False)
        self.assertEqual(run.returncode, 1)
        self.assertIn("BLOCKED", run.stderr)
        self.assertIn("stale or invalid head", run.stderr)
        self.assertNotIn(secret, run.stderr + run.stdout)
        self.assertNotIn(str(path), run.stderr)
        row.update(head=self.git("rev-parse", "HEAD").decode().strip(), spec_sha256="0" * 64)
        path.write_text(json.dumps(row), encoding="utf-8")
        run = subprocess.run([sys.executable, "-B", str(tool), "--spec", SPEC, "--checkpoint", str(path)],
                             cwd=self.root, capture_output=True, text=True, check=False)
        self.assertEqual(run.returncode, 1)
        self.assertIn("stale or invalid specification", run.stderr)
        path.write_text("{broken " + secret, encoding="utf-8")
        run = subprocess.run([sys.executable, "-B", str(tool), "--spec", SPEC, "--checkpoint", str(path)],
                             cwd=self.root, capture_output=True, text=True, check=False)
        self.assertEqual(run.returncode, 1)
        self.assertEqual(run.stderr.strip(), "BLOCKED: invalid, missing, or uncommitted context input")
        self.assertNotIn(secret, run.stderr + run.stdout)

    def test_resume_all_stages(self):
        path = self.root / "checkpoint.json"
        row = dict(version=1, head=self.git("rev-parse", "HEAD").decode().strip(),
                   spec_sha256=hashlib.sha256((self.root / SPEC).read_bytes()).hexdigest(),
                   requirement_ids=["PILOT-001-001"], objective="goal", preserve=["layout"],
                   proposals=[], unresolved=[], max_attempts=1, attempts=[])
        for status, stage in [("not_started", "plan"), ("retry", "review_retry"),
                              ("blocked", "stop"), ("exhausted", "stop"),
                              ("ready_for_review", "human_review")]:
            with self.subTest(status=status):
                row["max_attempts"] = 2 if status == "retry" else 1
                row["attempts"] = [] if status == "not_started" else [
                    dict(hypothesis="A", action="inspect", observation="observed",
                         evidence="fixture-1", result=status,
                         next_hypothesis="B" if status == "retry" else "")]
                path.write_text(json.dumps(row), encoding="utf-8")
                result = plan(self.root, SPEC, checkpoint=path)
                self.assertEqual(result["resume"]["stage"], stage)
                self.assertEqual(plan(self.root, SPEC, budget=1024,
                                      checkpoint=path)["resume"]["stage"], "stop")

    def test_status_only_cli_keeps_validation_and_bounds(self):
        path = self.root / "checkpoint.json"
        secret = "do-not-echo-SECRET-objective"
        row = dict(version=1, head=self.git("rev-parse", "HEAD").decode().strip(),
                   spec_sha256=hashlib.sha256((self.root / SPEC).read_bytes()).hexdigest(),
                   requirement_ids=["PILOT-001-001"], objective=secret,
                   preserve=["layout"], proposals=[], unresolved=["check"],
                   max_attempts=2, attempts=[])
        path.write_text(json.dumps(row), encoding="utf-8")
        tool = Path(__file__).with_name("context_plan.py")
        cmd = [sys.executable, "-B", str(tool), "--spec", SPEC]

        def invoke(*args):
            return subprocess.run([*cmd, *args], cwd=self.root, capture_output=True,
                                  text=True, check=False)

        full = invoke("--checkpoint", str(path))
        compact = invoke("--checkpoint", str(path), "--status-only")
        self.assertEqual(full.returncode, 0)
        self.assertEqual(compact.returncode, full.returncode)
        detailed, short = json.loads(full.stdout), json.loads(compact.stdout)
        self.assertEqual(short["mode"], "status_only")
        self.assertFalse(short["execution_authorized"])
        for key in ("head", "spec_id", "status", "resume", "required_bytes", "budget_bytes"):
            self.assertEqual(short[key], detailed[key])
        self.assertEqual(short["required_count"], len(detailed["required"]))
        for key in ("required", "optional_selected", "optional_deferred"):
            self.assertNotIn(key, short)
        self.assertNotIn(secret, compact.stdout + compact.stderr)
        self.assertLess(len(compact.stdout.encode()), len(full.stdout.encode()))

        blocked = invoke("--checkpoint", str(path), "--status-only", "--budget-bytes", "1024")
        self.assertEqual(blocked.returncode, 2)
        self.assertEqual(json.loads(blocked.stdout)["resume"]["stage"], "stop")
        for args in (("--status-only",),
                     ("--status-only", "--checkpoint", str(path), "--extra", "docs/small.md")):
            invalid = invoke(*args)
            self.assertNotEqual(invalid.returncode, 0)
            self.assertEqual(invalid.stdout, "")

        for field, bad in (("head", "0" * 40), ("spec_sha256", "0" * 64)):
            invalid_row = dict(row, **{field: bad})
            path.write_text(json.dumps(invalid_row), encoding="utf-8")
            stale = invoke("--status-only", "--checkpoint", str(path))
            self.assertEqual(stale.returncode, 1)
            self.assertNotIn(secret, stale.stdout + stale.stderr)
            self.assertEqual(stale.stdout, "")
        path.write_text(json.dumps(row), encoding="utf-8")
        self.git("rm", COMMON[0])
        self.git("commit", "-qm", "remove required")
        row["head"] = self.git("rev-parse", "HEAD").decode().strip()
        path.write_text(json.dumps(row), encoding="utf-8")
        missing = invoke("--status-only", "--checkpoint", str(path))
        self.assertEqual(missing.returncode, 1)
        self.assertEqual(missing.stdout, "")

    def test_missing_required_rejected(self):
        self.git("rm", COMMON[0])
        self.git("commit", "-qm", "remove required")
        with self.assertRaises(ValueError):
            plan(self.root, SPEC)

    def test_code_ui_include_lint(self):
        for domain in ("code", "ui"):
            self.assertIn("docs/agent-guides/lint.md", DOMAINS[domain])
        self.assertNotIn("docs/agent-guides/lint.md", COMMON)
        self.assertNotIn("docs/agent-guides/lint.md", DOMAINS["harness"])


class RepositoryContextSmoke(unittest.TestCase):
    def test_committed_repository_plan(self):
        root = Path(__file__).resolve().parents[2]
        spec = "docs/specs/context-plan/spec.json"
        result = plan(root, spec, ["AGENTS.md", "docs/agent-guides/agent-loop.md"])
        self.assertEqual(result["status"], "ready")
        self.assertEqual(result["optional_selected"], [])
        self.assertEqual(result["selected_bytes"], sum(r["bytes"] for r in result["required"]))
        self.assertEqual(len({r["path"] for r in result["required"]}), len(result["required"]))
        self.assertIn("docs/agent-guides/agent-loop.md", [r["path"] for r in result["required"]])
        print("Repository context smoke: required documents =", len(result["required"]),
              "bytes =", result["required_bytes"])


if __name__ == "__main__":
    unittest.main()
