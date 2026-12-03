"""Changed-file lint pilot; read-only, no AI, no arbitrary spec commands."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
JS = {".js", ".mjs", ".cjs"}
RUFF_RULES = "F821,F822,F823,F601,F602,E722"


def select(data):
    parts = data.split(b"\0")
    if parts[-1] != b"" or len(parts) % 2 != 1:
        raise ValueError("unexpected git name-status format")
    rows = []
    for i in range(0, len(parts) - 1, 2):
        status, raw = parts[i:i+2]
        name = os.fsdecode(raw)
        suffix = Path(name).suffix
        if suffix in JS:
            tool = "eslint"
        elif suffix == ".py":
            tool = "ruff"
        elif name.startswith(".github/workflows/") and suffix in {".yml", ".yaml"}:
            tool = "actionlint"
        else:
            continue
        rows.append((status.decode("ascii"), name, tool))
    return rows


def changed(base):
    if not base or len(base) != 40 or any(c not in "0123456789abcdef" for c in base):
        raise ValueError("base must be a full Git commit SHA")
    data = subprocess.check_output(
        ["git", "diff", "--no-renames", "--diff-filter=AMT", "--name-status", "-z", base + "...HEAD"],
        cwd=ROOT,
    )
    return select(data)


def run_tool(tool, file, deps, actionlint):
    file = str(file)
    if tool == "eslint":
        cmd = ["node", str(ROOT / "tools/lint/eslint-one.mjs"), str(deps), file]
    elif tool == "ruff":
        cmd = ["ruff", "check", "--isolated", "--no-cache", "--output-format", "json",
               "--select", RUFF_RULES, "--", file]
    elif tool == "actionlint":
        cmd = [str(actionlint), "-shellcheck=", "-pyflakes=", "-format", "{{json .}}", file]
    else:
        raise ValueError("unknown tool")
    result = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=60, check=False)
    if result.returncode not in (0, 1):
        raise RuntimeError(f"{tool} execution failed (exit {result.returncode})")
    # A tool failure must not be mistaken for a legacy advisory.
    try:
        raw = json.loads(result.stdout) if result.stdout.strip() else None
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"{tool} emitted invalid JSON") from exc
    if raw is None and tool == "actionlint" and result.returncode == 0:
        raw = []
    if not isinstance(raw, list) or bool(raw) != (result.returncode == 1):
        raise RuntimeError(f"{tool} result/exit mismatch")
    findings = []
    for item in raw:
        if tool == "ruff":
            findings.append({"rule": item["code"], "line": item["location"]["row"],
                             "column": item["location"]["column"]})
        elif tool == "actionlint":
            findings.append({"rule": item["kind"], "line": item["line"], "column": item["column"]})
        else:
            findings.append({"rule": item["rule"], "line": item["line"], "column": item["column"]})
    return findings


def disposition(status, findings):
    if not findings:
        return "passed"
    return "failed" if status == "A" else "advisory"


def summarize(records):
    """Bounded AI-facing report; complete diagnostic records stay in JSON."""
    counts = {state: 0 for state in ("passed", "advisory", "failed", "blocked")}
    for row in records:
        counts[row["status"]] += 1
    examples = []
    for state in ("blocked", "failed", "advisory"):
        for row in records:
            if row["status"] != state or len(examples) >= 10:
                continue
            example = {"status": state, "file": row["file"], "tool": row["tool"]}
            if row.get("findings"):
                example["first"] = row["findings"][0]
                example["finding_count"] = len(row["findings"])
            if row.get("reason"):
                example["reason"] = row["reason"]
            examples.append(example)
    return {"checked": len(records), "counts": counts, "examples": examples,
            "omitted_problem_files": len(records) - counts["passed"] - len(examples)}


def self_test(deps, actionlint):
    good_yml = "name: smoke\non: push\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo ok\n"
    cases = [
        ("eslint", "good.mjs", "const a = {x: 1};\n", False),
        ("eslint", "bad.mjs", "const a = {x: 1, x: 2};\n", True),
        ("eslint", "classic.js", "with ({x: 1}) { x; }\n", False),
        ("eslint", "unreachable.js", "function f() { return 1; f(); }\n", True),
        ("eslint", "typeof.js", "if (typeof x === 'strnig') {}\n", True),
        ("ruff", "good.py", "value = 1\n", False),
        ("ruff", "bad.py", "print(undefined_value)\n", True),
        ("actionlint", ".github/workflows/good.yml", good_yml, False),
        ("actionlint", ".github/workflows/bad.yml", good_yml.replace("runs-on:", "wrong-key:"), True),
    ]
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        for tool, name, source, bad in cases:
            file = folder / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text(source, encoding="utf-8")
            findings = run_tool(tool, file, deps, actionlint)
            if bool(findings) != bad:
                raise RuntimeError(f"fixture mismatch: {tool} {name}")
            print(f"fixture PASS: {tool} {name}")
    rows = select(b"A\0x.py\0M\0foo bar.js\0M\0.github/workflows/test.yml\0A\0image.png\0")
    assert rows == [("A", "x.py", "ruff"), ("M", "foo bar.js", "eslint"),
                    ("M", ".github/workflows/test.yml", "actionlint")]
    assert disposition("A", [{}]) == "failed"
    assert disposition("M", [{}]) == "advisory"
    assert disposition("A", []) == "passed"
    sample = [{"status": "advisory", "file": str(i), "tool": "ruff", "findings": [{"rule": "F821", "line": 1, "column": 1}]} for i in range(25)]
    sample.append({"status": "blocked", "file": "blocked.py", "tool": "ruff", "reason": "TimeoutExpired"})
    compact = summarize(sample)
    assert compact["counts"]["advisory"] == 25 and compact["counts"]["blocked"] == 1
    assert len(compact["examples"]) == 10 and compact["examples"][0]["status"] == "blocked"
    assert compact["omitted_problem_files"] == 16
    print("fixture PASS: bounded diagnostic summary")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base")
    parser.add_argument("--deps", type=Path, required=True)
    parser.add_argument("--actionlint", type=Path, required=True)
    parser.add_argument("--report", type=Path)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    deps, actionlint = args.deps.resolve(), args.actionlint.resolve()
    if args.self_test:
        self_test(deps, actionlint)
        return 0
    if not args.base or not args.report:
        parser.error("--base and --report required for changed-file checks")
    records = []
    for status, name, tool in changed(args.base):
        file = ROOT / name
        row = {"file": name, "change": status, "tool": tool}
        try:
            if not file.is_file() or file.is_symlink() or not file.resolve().is_relative_to(ROOT):
                raise RuntimeError("not a regular in-repository file")
            findings = run_tool(tool, file, deps, actionlint)
            row.update(status=disposition(status, findings), findings=findings)
        except (OSError, subprocess.SubprocessError, RuntimeError, ValueError, KeyError, TypeError) as exc:
            row.update(status="blocked", reason=type(exc).__name__)
        records.append(row)
    report = {"head": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
              "base": args.base, "summary": summarize(records), "records": records}
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, ensure_ascii=True, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report["summary"], ensure_ascii=True))
    return int(any(r["status"] in {"failed", "blocked"} for r in records))


if __name__ == "__main__":
    raise SystemExit(main())
