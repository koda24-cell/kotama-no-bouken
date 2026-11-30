"""Read-only development context index. No source contents, secrets or AI calls."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

DOCS = (
    "AGENTS.md",
    "docs/GEMINI_COLLABORATION.md",
    "docs/3d/BLENDER_DOCKER_HANDOFF.md",
    "docs/3d/ASSET_PROMOTION_POLICY.md",
    "docs/3d/TOOLING_AUTO_SHARE_POLICY.md",
    "docs/3d/SHARED_TOOLING_CATALOG.md",
    "docs/3d/BLENDER_SHARED_EXECUTION_ENTRYPOINT.md",
)
SHA = re.compile(r"[0-9a-f]{40}")
STATES = {"OPEN", "CLOSED", "MERGED"}

def git(root, *args):
    return subprocess.check_output(["git", "-C", str(root), *args])

def index(root, prs):
    commit = git(root, "rev-parse", "HEAD").decode().strip()
    if not SHA.fullmatch(commit):
        raise ValueError("Invalid source SHA")
    docs = []
    for path in DOCS:
        data = git(root, "show", f"{commit}:{path}")
        if not data or len(data) > 2_000_000:
            raise ValueError(f"Invalid document size: {path}")
        docs.append({"path": path, "bytes": len(data),
                     "sha256": hashlib.sha256(data).hexdigest()})
    if not isinstance(prs, list) or len(prs) > 20:
        raise ValueError("Expected at most 20 PR records")
    records = []
    for pr in prs:
        number = pr["number"]
        head = pr["headRefOid"]
        state = pr["state"]
        if type(number) is not int or number < 1 or not SHA.fullmatch(head):
            raise ValueError("Invalid PR identity")
        if state not in STATES or pr["baseRefName"] != "development":
            raise ValueError("Unexpected PR target or state")
        if type(pr["isDraft"]) is not bool:
            raise ValueError("Invalid draft status")
        records.append({"number": number, "head_sha": head,
                        "state": state, "draft": pr["isDraft"]})
    return {"schema": 1, "source_sha": commit, "source_ref": "development",
            "documents": docs, "pull_requests": records,
            "approval": "NOT_APPROVED", "external_ai_called": False}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--prs", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    payload = index(args.source, json.loads(args.prs.read_text(encoding="utf-8")))
    args.output.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"Indexed {len(payload['documents'])} documents and {len(payload['pull_requests'])} PRs")

if __name__ == "__main__":
    main()
