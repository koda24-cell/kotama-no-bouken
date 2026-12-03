"""Compact existing runner report; never forward log/reason strings."""
import argparse
import json
import re
import sys
from pathlib import Path

MAX_BYTES = 1024 * 1024
IDS = ("harness-tests", "changed-file-qa", "browser-smoke", "domain-qa", "human-review")
STATES = ("passed", "failed", "not_checked", "blocked", "running")

def summarize(data, head, base, spec_sha256):
    if not re.fullmatch(r"[0-9a-f]{40}", head) or (base is not None and not re.fullmatch(r"[0-9a-f]{40}", base)) or not re.fullmatch(r"[0-9a-f]{64}", spec_sha256):
        raise ValueError("invalid expected identity")
    if not isinstance(data, dict) or data.get("format") != 2:
        raise ValueError("unsupported runner report")
    if (data.get("head"), data.get("base"), data.get("spec_sha256")) != (head, base, spec_sha256):
        raise ValueError("identity mismatch")
    if "base" not in data:
        raise ValueError("base missing")
    rows = data.get("checks")
    if not isinstance(rows, list) or not rows or len(rows) > len(IDS):
        raise ValueError("invalid check list")
    counts = dict.fromkeys(STATES, 0)
    checks = {}
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("invalid row")
        key, state = row.get("check"), row.get("status")
        if not isinstance(key, str) or key not in IDS or key in checks or not isinstance(state, str) or state not in STATES:
            raise ValueError("invalid check or status")
        if state == "passed" and (row.get("mode") != "local" or key not in ("harness-tests", "changed-file-qa")):
            raise ValueError("external check cannot be passed by local runner")
        counts[state] += 1
        checks[key] = state
    code = 1 if counts["failed"] or counts["blocked"] else 2 if counts["not_checked"] or counts["running"] else 0
    result = {
        "unit": "check_groups", "head": head, "base": base, "spec_sha256": spec_sha256,
        "counts": counts, "checks": checks,
        "status": ("group_passed", "failed_or_blocked", "not_checked")[code],
        "limitation": "format and identity only; compare planned checks and real evidence; not approval",
    }
    return result, code

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--report", required=True, type=Path)
    p.add_argument("--head", required=True)
    p.add_argument("--base", required=True)
    p.add_argument("--spec-sha256", required=True)
    args = p.parse_args()
    try:
        with args.report.open("rb") as stream:
            raw = stream.read(MAX_BYTES + 1)
        if len(raw) > MAX_BYTES:
            raise ValueError("report too large")
        result, code = summarize(json.loads(raw), args.head, None if args.base == "none" else args.base, args.spec_sha256)
    except (ValueError, OSError, TypeError, RecursionError):
        print('{"status":"blocked","reason":"invalid_or_unreadable_report"}')
        return 1
    print(json.dumps(result, ensure_ascii=True, separators=(",", ":")))
    return code

if __name__ == "__main__":
    sys.exit(main())
