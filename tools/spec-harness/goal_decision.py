"""Classify an existing runner report. No execution, approval or permission grant."""
import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

from check_registry import select
from harness import validate, git

STATES = {"passed", "failed", "not_checked", "blocked", "running"}
REVIEWS = {"passed", "failed", "not_checked", "blocked"}


def decide(spec, report, head, base, digest, attempt, limit,
           review=None, retryable=False, stop=False):
    validate(spec)
    if (type(attempt) is not int or type(limit) is not int
            or not 1 <= attempt <= limit <= 3
            or not isinstance(report, dict)):
        return "blocked"
    if stop:
        return "blocked"
    if (not re.fullmatch(r"[0-9a-f]{40}", head)
            or not re.fullmatch(r"[0-9a-f]{40}", base)
            or not re.fullmatch(r"[0-9a-f]{64}", digest)
            or any(report.get(k) != v for k, v in (
                ("format", 2), ("head", head), ("base", base),
                ("spec", spec["id"]), ("spec_sha256", digest)))):
        return "blocked"
    if review is None:
        review_status = "not_checked"
    elif (not isinstance(review, dict)
          or set(review) != {"head", "base", "spec_sha256", "status", "source"}
          or any(review.get(k) != v for k, v in (
              ("head", head), ("base", base), ("spec_sha256", digest)))
          or not isinstance(review.get("status"), str)
          or review["status"] not in REVIEWS
          or not isinstance(review.get("source"), str)
          or not 0 < len(review["source"].strip()) <= 800
          or len(review["source"]) > 800):
        return "blocked"
    else:
        review_status = review["status"]
    if review_status == "blocked":
        return "blocked"
    rows = report.get("checks")
    expected = select(spec)
    if not isinstance(rows, list) or len(rows) != len(expected):
        return "blocked"
    for row, want in zip(rows, expected):
        if (not isinstance(row, dict)
                or any(row.get(k) != want[k] for k in ("check", "mode", "requirements"))
                or not isinstance(row.get("status"), str)
                or row["status"] not in STATES):
            return "blocked"
        if row["mode"] == "external" and row["status"] != "not_checked":
            # The runner cannot perform or approve an external check.
            return "blocked"
    local = [r["status"] for r in rows if r["mode"] == "local"]
    if "blocked" in local or "running" in local:
        return "blocked"
    if "failed" in local or review_status == "failed":
        if not retryable:
            return "blocked"
        return "retry" if attempt < limit else "exhausted"
    if any(s != "passed" for s in local):
        return "blocked"
    if review_status != "passed":
        return "await_reviewer"
    if any(r["mode"] == "external" for r in rows):
        return "await_external"
    return "ready_for_review"


def checkpoint_budget(record, attempt, limit):
    """Bind the declared attempt to an already validated context checkpoint."""
    attempts = record["attempts"]
    if record["max_attempts"] != limit:
        raise ValueError("attempt budget differs from checkpoint")
    if any(row["result"] != "retry" for row in attempts):
        raise ValueError("checkpoint already has a terminal result")
    if attempt != len(attempts) + 1 or attempt > limit:
        raise ValueError("attempt number differs from checkpoint")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--spec", required=True, type=Path)
    p.add_argument("--report", required=True, type=Path)
    p.add_argument("--base", required=True)
    p.add_argument("--attempt", required=True, type=int)
    p.add_argument("--max-attempts", required=True, type=int)
    p.add_argument("--review-record", type=Path, help="revision-bound independent review JSON outside repo")
    p.add_argument("--retryable", action="store_true")
    p.add_argument("--stop", action="store_true")
    p.add_argument("--checkpoint", type=Path,
                   help="existing context_record checkpoint outside repo; binds --attempt to recorded attempts")
    a = p.parse_args()
    try:
        root = Path(git("rev-parse", "--show-toplevel")).resolve()
        if Path.cwd().resolve() != root or git("status", "--porcelain"):
            raise ValueError("requires clean repository root")
        rel = a.spec.resolve().relative_to(root).as_posix()
        if (not re.fullmatch(r"docs/specs/[^/]+/spec\.json", rel)
                or a.report.resolve().is_relative_to(root)
                or not re.fullmatch(r"[0-9a-f]{40}", a.base)):
            raise ValueError("invalid paths or base")
        head = git("rev-parse", "HEAD")
        raw = subprocess.check_output(["git", "show", head + ":" + rel])
        if raw != a.spec.read_bytes() or git("rev-parse", "--verify", a.base + "^{commit}") != a.base:
            raise ValueError("stale spec or base")
        with a.report.open("rb") as f:
            data = f.read(131073)
        if len(data) > 131072:
            raise ValueError("report too large")
        review = None
        if a.review_record is not None:
            if a.review_record.resolve().is_relative_to(root):
                raise ValueError("review must be outside repository")
            with a.review_record.open("rb") as f:
                review_raw = f.read(8193)
            if len(review_raw) > 8192:
                raise ValueError("review record too large")
            review = json.loads(review_raw)
            if not isinstance(review, dict):
                raise ValueError("invalid review record")
        if a.checkpoint is not None:
            from context_record import read_record, validate_record
            if a.checkpoint.resolve().is_relative_to(root):
                raise ValueError("checkpoint must be outside repository")
            record = validate_record(read_record(a.checkpoint), json.loads(raw), head,
                                     hashlib.sha256(raw).hexdigest())
            checkpoint_budget(record, a.attempt, a.max_attempts)
        result = decide(json.loads(raw), json.loads(data), head, a.base,
                        hashlib.sha256(raw).hexdigest(), a.attempt, a.max_attempts,
                        review, a.retryable, a.stop)
    except (OSError, ValueError, TypeError, KeyError, RecursionError, subprocess.CalledProcessError):
        result = "blocked"
    print(json.dumps({"decision": result, "approval": False}, ensure_ascii=False))
    return 1 if result in ("blocked", "exhausted") else 2 if result != "ready_for_review" else 0


if __name__ == "__main__":
    sys.exit(main())
