"""Read-only readiness check; never installs or substitutes a lint engine."""
import argparse
import json
import platform
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def version_command(command, pattern):
    try:
        p = subprocess.run(command, capture_output=True, text=True, timeout=8, check=False)
        match = re.fullmatch(pattern, p.stdout.splitlines()[0].strip()) if p.stdout.splitlines() else None
        return match.group(1) if p.returncode == 0 and match else None
    except (OSError, subprocess.SubprocessError, UnicodeError):
        return None


def package_version(package_json):
    try:
        with package_json.open("rb") as f:
            raw = f.read(262145)
        if len(raw) > 262144:
            return None
        data = json.loads(raw)
        value = data.get("version") if isinstance(data, dict) else None
        return value if isinstance(value, str) and re.fullmatch(r"\d+\.\d+\.\d+", value) else None
    except (OSError, ValueError, UnicodeError, RecursionError):
        return None


def classify(versions):
    def exact(name, expected):
        return versions.get(name) == expected

    def prefix(name, expected):
        value = versions.get(name)
        return isinstance(value, str) and value.startswith(expected)

    node = versions.get("node") or ""
    node_match = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)", node)
    node_ci = bool(node_match and int(node_match[1]) == 22 and int(node_match[2]) >= 13)
    checks = {
        "node_ci": node_ci,
        "python_ci": prefix("python", "3.12."),
        "git": bool(versions.get("git")),
        "eslint": exact("eslint", "10.15.0"),
        "ruff": exact("ruff", "0.14.8"),
        "actionlint": exact("actionlint", "1.7.7"),
        "hook_typescript": exact("hook_typescript", "5.8.3"),
    }
    lint = all(checks[k] for k in ("node_ci", "python_ci", "git", "eslint", "ruff", "actionlint"))
    return {
        "versions": versions, "checks": checks,
        "formal_lint": "ready_for_fixture" if lint else "blocked_or_different_runtime",
        "hook_syntax": "ready_for_fixture" if node_ci else "not_checked",
        "hook_cleanup": "ready_for_fixture" if node_ci and checks["hook_typescript"] else "blocked_or_different_runtime",
        "actual_lint": "not_checked", "native_hook": "not_checked",
        "ci_fallback": "existing_quality_lint_workflow",
    }


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--deps", type=Path, help="existing trusted ESLint dependency directory")
    p.add_argument("--actionlint", type=Path, help="existing trusted actionlint executable")
    a = p.parse_args()
    versions = {
        "node": version_command(["node", "--version"], r"v(\d+\.\d+\.\d+)"),
        "python": platform.python_version(),
        "git": version_command(["git", "--version"], r"git version (\d+\.\d+\.\d+)(?:[.][\w.]+)?"),
        "eslint": package_version(a.deps / "node_modules/eslint/package.json") if a.deps else None,
        "ruff": version_command(["ruff", "--version"], r"ruff (\d+\.\d+\.\d+)"),
        "actionlint": version_command([str(a.actionlint.resolve()), "-version"], r"(?:actionlint version )?(\d+\.\d+\.\d+)") if a.actionlint else None,
        "hook_typescript": package_version(ROOT / "tools/hooks/node_modules/typescript/package.json"),
    }
    report = classify(versions)
    print(json.dumps(report, ensure_ascii=True))
    return 0 if report["formal_lint"] == "ready_for_fixture" else 2


if __name__ == "__main__":
    raise SystemExit(main())
