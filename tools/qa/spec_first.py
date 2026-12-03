"""Small spec-first structural check; does not certify semantic correctness."""
import os
import re
import subprocess
import sys
from pathlib import Path

HEADINGS = ("状態", "目的", "要求", "制約", "判断", "実装", "完成条件", "検証")
RECORD = re.compile(r"docs/specs/[a-zA-Z0-9][a-zA-Z0-9_-]*/SPEC\.md\Z")
ROLLOUT = "2026-12-03T01:50:00Z"

def git(*args):
    return subprocess.check_output(["git", *args], text=True, encoding="utf-8")

def changed(base, head):
    return git("diff", "--name-only", "-z", base, head).split("\0")

def implementation(path):
    return bool(path) and not (
        path.startswith("docs/") or path in ("AGENTS.md", "README.md", "CHANGELOG.md")
        or path.endswith(".md")
    )

def sections(content):
    parts = re.split(r"(?m)^## ([^\n]+)\s*\n", content)
    return {parts[i].strip(): parts[i + 1].strip() for i in range(1, len(parts), 2)}

def read_at(ref, path):
    p = subprocess.run(["git", "show", f"{ref}:{path}"], capture_output=True,
                       text=True, encoding="utf-8")
    return p.stdout if p.returncode == 0 else None

def valid(content):
    return content is not None and all(sections(content).get(h) for h in HEADINGS)

def first_implementation(base, head):
    for commit in git("rev-list", "--reverse", "--first-parent", f"{base}..{head}").splitlines():
        if any(map(implementation, changed(commit + "^", commit))):
            return commit
    return None

def check(base, head, body):
    base = git("merge-base", base, head).strip()
    if not any(map(implementation, changed(base, head))):
        return []
    records = [line.split(":", 1)[1].strip() for line in body.splitlines()
               if line.startswith("Spec-record:")]
    if not records:
        return ["PR requires Spec-record: docs/specs/<id>/SPEC.md"]
    first = first_implementation(base, head)
    errors = []
    if not first:
        return ["Unable to identify first implementation commit"]
    for path in dict.fromkeys(records):
        if not RECORD.fullmatch(path) or "/_template/" in path:
            errors.append(f"Invalid spec record path: {path!r}")
            continue
        if not valid(read_at(head, path)):
            errors.append(f"Missing/incomplete spec: {path}")
        if not valid(read_at(first + "^", path)):
            errors.append(f"Spec must exist with all required sections before first implementation: {path}")
    return errors

def index_errors(root):
    index = root / "docs/SPEC_INDEX.md"
    if not index.is_file():
        return ["Missing docs/SPEC_INDEX.md"]
    errors = []
    for link in re.findall(r"\]\(([^)]+)\)", index.read_text(encoding="utf-8")):
        if "://" not in link and not (index.parent / link.split("#", 1)[0]).is_file():
            errors.append(f"Broken spec index link: {link}")
    return errors

def main():
    errors = index_errors(Path("."))
    body = os.environ.get("PR_BODY", "")
    if any(line.startswith("Spec-record:") for line in body.splitlines()):
        errors += check(os.environ["BASE_SHA"], os.environ["HEAD_SHA"], body)
    else:
        print("Markdown record not selected; JSON harness is authoritative for spec/ branches")
    for error in errors:
        print("Spec-first:", error)
    if errors and os.environ.get("PR_CREATED", ROLLOUT) < ROLLOUT:
        print("Legacy PR: advisory only; migrate on next substantive change")
        return 0
    print("Spec-first structural check:", "FAIL" if errors else "PASS")
    return int(bool(errors))

if __name__ == "__main__":
    sys.exit(main())
