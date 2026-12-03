"""Read-only, commit-bound document selection. No content or external calls."""
import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

from harness import validate
from context_record import CheckpointError, read_record, validate_record

COMMON = (
    "AGENTS.md",
    "docs/3d/BLENDER_DOCKER_HANDOFF.md",
    "docs/3d/ASSET_PROMOTION_POLICY.md",
    "docs/SPEC_INDEX.md",
    "docs/agent-guides/spec-first.md",
    "docs/agent-guides/spec-harness.md",
    "docs/agent-guides/context-feedback.md",
    "docs/agent-guides/agent-loop.md",
)
DOMAINS = {
    "3d": ("docs/agent-guides/3d.md", "docs/agent-guides/tooling.md"),
    "illustration": ("docs/agent-guides/tooling.md", "docs/agent-guides/publication.md"),
    "animation": ("docs/agent-guides/tooling.md", "docs/agent-guides/publication.md"),
    "audio": ("docs/agent-guides/tooling.md",),
    "ui": ("docs/agent-guides/regression.md", "docs/LIGHTWEIGHT_QA.md", "docs/agent-guides/lint.md"),
    "code": ("docs/agent-guides/regression.md", "docs/LIGHTWEIGHT_QA.md", "docs/agent-guides/lint.md"),
    "docs": (),
    "harness": ("docs/agent-guides/spec-harness-adapters.md", "docs/agent-guides/harness-quality-principles.md"),
}
SPEC_PATH = re.compile(r"docs/specs/[A-Za-z0-9_-]+/spec\.json")
DOC_PATH = re.compile(r"docs/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+\.(?:md|json)")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def git(root, *args):
    return subprocess.check_output(["git", "-C", str(root), *args])


def metadata(root, head, path):
    # ls-tree ensures no symlinks, submodules or directories are selected.
    raw = git(root, "ls-tree", "-z", "-l", head, "--", path)
    rows = raw.rstrip(b"\0").split(b"\0") if raw else []
    require(len(rows) == 1, "missing or ambiguous document")
    info, actual = rows[0].split(b"\t", 1)
    mode, kind, sha, size = info.decode("ascii").split()
    require(actual.decode("utf-8") == path and mode in ("100644", "100755")
            and kind == "blob" and re.fullmatch(r"[0-9a-f]{40}", sha),
            "unsupported document")
    return {"path": path, "blob_sha": sha, "bytes": int(size)}


def plan(root, spec_path, extra=(), budget=96 * 1024, checkpoint=None):
    require(isinstance(spec_path, str) and SPEC_PATH.fullmatch(spec_path), "invalid spec path")
    require(type(budget) is int and 1024 <= budget <= 1024 * 1024, "invalid byte budget")
    require(len(extra) <= 20 and all(isinstance(p, str) and (p in COMMON or DOC_PATH.fullmatch(p))
            and all(x not in (".", "..") for x in p.split("/")) for p in extra),
            "invalid optional document path")
    head = git(root, "rev-parse", "HEAD").decode().strip()
    require(re.fullmatch(r"[0-9a-f]{40}", head), "invalid head")
    spec_meta = metadata(root, head, spec_path)
    require(spec_meta["bytes"] <= 128 * 1024, "spec too large")
    raw = git(root, "show", head + ":" + spec_path)
    path = root / spec_path
    require(path.is_file() and not path.is_symlink() and path.read_bytes() == raw,
            "working specification differs from committed version")
    spec = validate(json.loads(raw))
    mandatory = list(dict.fromkeys((*COMMON, spec_path, *DOMAINS[spec["domain"]])))
    required = [metadata(root, head, p) for p in mandatory]
    mandatory_bytes = sum(row["bytes"] for row in required)
    selected, deferred = [], []
    total = mandatory_bytes
    for p in dict.fromkeys(extra):
        if p in mandatory:
            continue
        row = metadata(root, head, p)
        if total + row["bytes"] > budget:
            deferred.append(row)
        else:
            selected.append(row)
            total += row["bytes"]
    result = {"version": 1, "head": head, "spec_id": spec["id"],
            "domain": spec["domain"], "budget_bytes": budget,
            "required_bytes": mandatory_bytes, "selected_bytes": total,
            "status": "blocked" if mandatory_bytes > budget else "ready",
            "required": required, "optional_selected": selected,
            "optional_deferred": deferred}
    if checkpoint is not None:
        record = validate_record(read_record(checkpoint), spec, head, hashlib.sha256(raw).hexdigest())
        attempts = record["attempts"]
        last = attempts[-1]["result"] if attempts else "not_started"
        stage = {"not_started": "plan", "retry": "review_retry", "blocked": "stop",
                 "exhausted": "stop", "ready_for_review": "human_review"}[last]
        result["resume"] = {"last_result": last, "stage": stage,
                            "remaining_attempts": record["max_attempts"] - len(attempts),
                            "requirement_ids": record["requirement_ids"],
                            "unresolved_count": len(record["unresolved"]),
                            "proposal_count": len(record["proposals"])}
        if result["status"] == "blocked":
            result["resume"]["stage"] = "stop"
    return result


def status_only(result):
    """Project a fully validated plan into a read-only status summary."""
    return {
        "version": result["version"], "mode": "status_only",
        "head": result["head"], "spec_id": result["spec_id"],
        "domain": result["domain"], "status": result["status"],
        "required_count": len(result["required"]),
        "required_bytes": result["required_bytes"],
        "budget_bytes": result["budget_bytes"],
        "resume": result["resume"],
        "execution_authorized": False,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--spec", required=True)
    parser.add_argument("--extra", action="append", default=[])
    parser.add_argument("--checkpoint", type=Path)
    parser.add_argument("--status-only", action="store_true",
                        help="Read-only checkpoint status, not a work or approval decision")
    parser.add_argument("--budget-bytes", type=int, default=96 * 1024)
    args = parser.parse_args()
    if args.status_only and (args.checkpoint is None or args.extra):
        parser.error("--status-only requires --checkpoint and does not accept --extra")
    root = Path(git(Path.cwd(), "rev-parse", "--show-toplevel").decode().strip())
    result = plan(root, args.spec, args.extra, args.budget_bytes, args.checkpoint)
    output = status_only(result) if args.status_only else result
    print(json.dumps(output, ensure_ascii=False, indent=None if args.status_only else 2))
    return 2 if result["status"] == "blocked" else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except CheckpointError as exc:
        print("BLOCKED: checkpoint " + str(exc), file=sys.stderr)
        sys.exit(1)
    except (ValueError, OSError, subprocess.CalledProcessError, TypeError, RecursionError):
        print("BLOCKED: invalid, missing, or uncommitted context input", file=sys.stderr)
        sys.exit(1)
