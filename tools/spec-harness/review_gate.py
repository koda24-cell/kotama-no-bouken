"""Read-only classification of revision-bound review records; no approval."""
import argparse
import json
import re
import sys
from pathlib import Path

PERSPECTIVES = {"security", "correctness", "performance", "maintainability"}
SEVERITIES = {"critical", "high", "medium", "low"}


def nonempty(value):
    return isinstance(value, str) and 0 < len(value.strip()) <= 800 and len(value) <= 800


def classify(record, head, base, digest, attempt, limit=3):
    def blocked():
        return {"decision": "blocked", "approval": False}
    if (type(attempt) is not int or type(limit) is not int
            or not 1 <= attempt <= limit <= 3
            or not isinstance(record, dict)):
        return blocked()
    for key, value, size in (("head", head, 40), ("base", base, 40),
                             ("spec_sha256", digest, 64)):
        if not isinstance(value, str) or not re.fullmatch(r"[0-9a-f]{%d}" % size, value) or record.get(key) != value:
            return blocked()
    rows = record.get("reviews")
    if not isinstance(rows, list) or len(rows) != 4:
        return blocked()
    seen, ids = set(), set()
    counts = {key: 0 for key in sorted(SEVERITIES)}
    uncertain = 0
    incomplete = False
    denied = False
    for row in rows:
        if not isinstance(row, dict):
            return blocked()
        role, status, findings = row.get("perspective"), row.get("status"), row.get("findings")
        if (not isinstance(role, str) or role not in PERSPECTIVES or role in seen
                or status not in ("complete", "not_checked", "blocked")
                or not nonempty(row.get("source")) or not isinstance(findings, list)):
            return blocked()
        seen.add(role)
        incomplete |= status != "complete"
        denied |= status == "blocked"
        for item in findings:
            if not isinstance(item, dict):
                return blocked()
            ident, severity, confidence = item.get("id"), item.get("severity"), item.get("confidence")
            if (not nonempty(ident) or ident in ids or not isinstance(severity, str)
                    or severity not in SEVERITIES or type(confidence) is not int
                    or not 0 <= confidence <= 100
                    or not all(nonempty(item.get(key)) for key in ("location", "impact", "evidence"))):
                return blocked()
            ids.add(ident)
            counts[severity] += 1
            uncertain += confidence < 80
    serious = counts["critical"] + counts["high"]
    if denied:
        decision = "blocked"
    elif serious:
        decision = "retry" if attempt < limit else "exhausted"
    elif incomplete:
        decision = "await_review"
    else:
        decision = "warning" if counts["medium"] + counts["low"] else "review_passed"
    return {"decision": decision, "counts": counts, "low_confidence": uncertain,
            "approval": False, "remaining_attempts": limit - attempt}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--record", required=True, type=Path)
    p.add_argument("--head", required=True)
    p.add_argument("--base", required=True)
    p.add_argument("--spec-sha256", required=True)
    p.add_argument("--attempt", required=True, type=int)
    p.add_argument("--limit", type=int, default=3)
    a = p.parse_args()
    try:
        with a.record.open("rb") as f:
            raw = f.read(65537)
        if len(raw) > 65536:
            raise ValueError("record too large")
        result = classify(json.loads(raw), a.head, a.base, a.spec_sha256, a.attempt, a.limit)
    except (OSError, ValueError, TypeError, RecursionError):
        result = {"decision": "blocked", "approval": False}
    print(json.dumps(result))
    return 0 if result["decision"] in ("review_passed", "warning") else 2 if result["decision"] in ("retry", "await_review") else 1


if __name__ == "__main__":
    sys.exit(main())
