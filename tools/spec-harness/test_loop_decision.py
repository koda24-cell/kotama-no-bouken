"""Evidence routing only. Never runs tests, edits files, or diagnoses failures."""
import argparse
import hashlib
import json
import re
from pathlib import Path

from vplan import validate as validate_plan


def require(condition, message):
    if not condition:
        raise ValueError(message)


def nonempty(value):
    return isinstance(value, str) and bool(value.strip()) and len(value) <= 500 and all(ord(c) >= 32 and ord(c) != 127 for c in value)


def decide(report, *, head, base, spec_hash, plan_hash, case_ids, attempt, maximum=3):
    for value, size in ((head, 40), (base, 40), (spec_hash, 64), (plan_hash, 64)):
        require(isinstance(value, str) and re.fullmatch("[0-9a-f]{" + str(size) + "}", value), "invalid identity")
    require(type(attempt) is int and type(maximum) is int and 1 <= attempt <= maximum <= 3, "invalid attempt limit")
    require(isinstance(case_ids, (list, tuple)) and case_ids and all(nonempty(x) for x in case_ids), "invalid planned cases")
    require(len(set(case_ids)) == len(case_ids), "duplicate planned case")
    require(isinstance(report, dict) and set(report) == {"head", "base", "spec_sha256", "plan_sha256", "attempt", "cases"}, "invalid report fields")
    require((report["head"], report["base"], report["spec_sha256"], report["plan_sha256"]) == (head, base, spec_hash, plan_hash), "stale report identity")
    require(type(report["attempt"]) is int and report["attempt"] == attempt, "stale attempt")
    require(isinstance(report["cases"], list), "invalid cases")
    seen = set()
    counts = {"passed": 0, "failed": 0, "not_checked": 0, "blocked": 0}
    categories = set()
    for case in report["cases"]:
        require(isinstance(case, dict) and set(case) == {"id", "status", "category", "evidence"}, "invalid case fields")
        cid, status, category, evidence = (case[k] for k in ("id", "status", "category", "evidence"))
        require(nonempty(cid) and cid in case_ids and cid not in seen, "unexpected or duplicate case")
        require(isinstance(status, str) and status in counts, "invalid status")
        require(nonempty(evidence), "missing evidence or stop reason")
        require((status == "failed" and category in ("T", "I", "E", "U")) or (status != "failed" and category is None), "invalid category")
        seen.add(cid)
        counts[status] += 1
        if status == "failed":
            categories.add(category)
    require(seen == set(case_ids), "missing planned cases")
    if counts["blocked"] or counts["not_checked"] or categories.intersection({"I", "E", "U"}):
        action = "stop_for_review"
    elif not categories:
        action = "ready_for_review"
    elif attempt >= maximum:
        action = "exhausted"
    else:
        action = "return_to_test_author"
    return {"action": action, "counts": counts, "categories": sorted(categories), "attempt": attempt, "max_attempts": maximum}


def read_json(path):
    raw = Path(path).read_bytes()
    require(len(raw) <= 1024 * 1024, "input too large")
    def unique(pairs):
        obj = {}
        for key, value in pairs:
            require(key not in obj, "duplicate JSON key")
            obj[key] = value
        return obj
    return json.loads(raw, object_pairs_hook=unique), hashlib.sha256(raw).hexdigest()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    for name in ("spec", "plan", "report", "head", "base"):
        p.add_argument("--" + name, required=True)
    p.add_argument("--case", action="append", required=True)
    p.add_argument("--attempt", type=int, required=True)
    p.add_argument("--maximum", type=int, default=3)
    args = p.parse_args()
    try:
        spec, spec_hash = read_json(args.spec)
        plan, plan_hash = read_json(args.plan)
        report, _ = read_json(args.report)
        planned = {c["id"] for c in validate_plan(spec, plan)}
        require(set(args.case) <= planned, "unknown selected case")
        result = decide(report, head=args.head, base=args.base, spec_hash=spec_hash,
                        plan_hash=plan_hash, case_ids=args.case, attempt=args.attempt, maximum=args.maximum)
    except (ValueError, OSError, TypeError, KeyError, RecursionError):
        print(json.dumps({"action": "blocked", "reason": "invalid_or_incomplete_evidence"}))
        return 1
    print(json.dumps(result, ensure_ascii=True))
    return 0 if result["action"] == "ready_for_review" else 2 if result["action"] == "return_to_test_author" else 1


if __name__ == "__main__":
    raise SystemExit(main())
