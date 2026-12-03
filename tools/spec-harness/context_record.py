"""Validate an optional, bounded context checkpoint; never execute its contents."""
import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

from harness import validate

MAX_BYTES = 24 * 1024
MAX_ATTEMPTS = 3
RESULTS = {"retry", "blocked", "exhausted", "ready_for_review"}


class CheckpointError(ValueError):
    """Raised only with fixed, code-defined reasons that never include record content."""


def require(ok, message):
    if not ok:
        raise CheckpointError(message)


def short(value, field, limit=800):
    require(isinstance(value, str) and 0 < len(value.strip()) <= limit
            and len(value) <= limit, "invalid " + field)


def fields(obj, names):
    require(isinstance(obj, dict) and set(obj) == set(names), "unexpected or missing fields")


def string_list(value, field):
    require(isinstance(value, list) and len(value) <= 12, "invalid " + field)
    for entry in value:
        short(entry, field, 400)


def read_record(path):
    with path.open("rb") as handle:
        raw = handle.read(MAX_BYTES + 1)
    require(len(raw) <= MAX_BYTES, "checkpoint exceeds byte budget")
    return json.loads(raw)


def validate_record(record, spec, head, digest):
    validate(spec)
    fields(record, ("version", "head", "spec_sha256", "requirement_ids",
                    "objective", "preserve", "proposals", "unresolved",
                    "max_attempts", "attempts"))
    require(type(record["version"]) is int and record["version"] == 1, "invalid version")
    require(isinstance(head, str) and re.fullmatch(r"[0-9a-f]{40}", head)
            and record["head"] == head, "stale or invalid head")
    require(isinstance(digest, str) and re.fullmatch(r"[0-9a-f]{64}", digest)
            and record["spec_sha256"] == digest, "stale or invalid specification")
    ids = record["requirement_ids"]
    known = {row["id"] for row in spec["requirements"]}
    require(isinstance(ids, list) and ids and all(isinstance(x, str) and x in known for x in ids)
            and len(ids) == len(set(ids)), "invalid requirement IDs")
    short(record["objective"], "objective")
    for field in ("preserve", "proposals", "unresolved"):
        string_list(record[field], field)
    limit = record["max_attempts"]
    require(type(limit) is int and 1 <= limit <= MAX_ATTEMPTS, "invalid attempt budget")
    attempts = record["attempts"]
    require(isinstance(attempts, list) and len(attempts) <= limit, "attempt budget exceeded")
    seen = set()
    for i, row in enumerate(attempts):
        fields(row, ("hypothesis", "action", "observation", "evidence", "result", "next_hypothesis"))
        for field in ("hypothesis", "action", "observation", "evidence"):
            short(row[field], field)
        key = " ".join(row["hypothesis"].casefold().split())
        require(key not in seen, "repeated hypothesis")
        seen.add(key)
        if i:
            prev = attempts[i - 1]
            require(prev["result"] == "retry", "attempt after terminal result")
            require(row["hypothesis"] == prev["next_hypothesis"], "retry hypothesis mismatch")
        result = row["result"]
        require(isinstance(result, str) and result in RESULTS, "invalid result")
        if result == "retry":
            require(i + 1 < limit, "retry at attempt limit")
            short(row["next_hypothesis"], "next hypothesis")
            require(" ".join(row["next_hypothesis"].casefold().split()) not in seen,
                    "repeated next hypothesis")
        else:
            require(row["next_hypothesis"] == "", "terminal result cannot request retry")
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--spec", type=Path, required=True)
    parser.add_argument("--record", type=Path, required=True)
    args = parser.parse_args()
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    root = Path(subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip()).resolve()
    relative = args.spec.resolve().relative_to(root).as_posix()
    require(re.fullmatch(r"docs/specs/[^/]+/spec\.json", relative), "invalid spec path")
    raw = subprocess.check_output(["git", "show", head + ":" + relative], cwd=root)
    require(raw == args.spec.read_bytes(), "uncommitted specification change")
    validate_record(read_record(args.record), json.loads(raw), head, hashlib.sha256(raw).hexdigest())
    print("PASS checkpoint structure only; evidence authenticity and approval are separate")


if __name__ == "__main__":
    try:
        main()
    except CheckpointError as exc:
        print("BLOCKED: " + str(exc), file=sys.stderr)
        sys.exit(1)
    except (ValueError, OSError, subprocess.CalledProcessError, TypeError, RecursionError):
        # Do not echo potentially sensitive untrusted checkpoint content.
        print("BLOCKED: invalid checkpoint, stale state, or unavailable input", file=sys.stderr)
        sys.exit(1)
