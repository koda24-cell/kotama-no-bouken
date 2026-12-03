"""Validate feature test traceability and render an unchecked tasklist (no execution)."""
import argparse
import json
from pathlib import Path
import re
import sys

from harness import validate as validate_spec

LEVELS = {"unit": "詳細設計", "integration": "基本設計", "system": "要件定義"}
PREFIX = {"unit": "UT", "integration": "IT", "system": "ST"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def single_line(value):
    return isinstance(value, str) and bool(value.strip()) and not any(ord(c) < 32 or ord(c) == 127 for c in value)


def validate(spec, plan):
    validate_spec(spec)
    require(isinstance(plan, dict) and type(plan.get("version")) is int
            and plan["version"] == 1, "invalid plan version")
    require(set(plan) == {"version", "cases", "not_applicable"}, "invalid plan fields")
    ids = {r["id"] for r in spec["requirements"]}
    cases = plan["cases"]
    require(isinstance(cases, list) and bool(cases), "cases required")
    seen, covered, levels = set(), set(), set()
    for case in cases:
        require(isinstance(case, dict) and set(case) == {"id", "level", "requirements", "expected", "ref"}, "invalid case fields")
        level = case["level"]
        require(isinstance(level, str) and level in LEVELS, "invalid level")
        cid = case["id"]
        require(isinstance(cid, str) and re.fullmatch(PREFIX[level] + r"-[A-Z0-9-]+", cid) and cid not in seen, "invalid or duplicate case id")
        reqs = case["requirements"]
        require(isinstance(reqs, list) and bool(reqs) and all(isinstance(r, str) and r in ids for r in reqs), "unknown or missing requirement")
        require(len(reqs) == len(set(reqs)), "duplicate requirement in case")
        require(single_line(case["expected"]) and single_line(case["ref"]), "expected result and test reference required")
        seen.add(cid)
        covered.update(reqs)
        levels.add(level)
    require(covered == ids, "uncovered requirement: " + ", ".join(sorted(ids - covered)))
    exclusions = plan["not_applicable"]
    require(isinstance(exclusions, list), "invalid not_applicable")
    excluded = set()
    for item in exclusions:
        require(isinstance(item, dict) and set(item) == {"level", "reason"}, "invalid exclusion fields")
        level = item["level"]
        require(isinstance(level, str) and level in LEVELS and level not in levels and level not in excluded, "invalid or conflicting excluded level")
        require(single_line(item["reason"]), "exclusion reason required")
        excluded.add(level)
    require(levels | excluded == set(LEVELS), "unaccounted test level")
    return cases


def render_tasklist(spec, plan):
    cases = validate(spec, plan)
    lines = ["# " + spec["id"] + " tasklist", "", "初期テンプレート：すべて未完了。実証と承認は別。", "",
             "- [ ] 正本仕様・設計・変更範囲確認",
             "- [ ] テスト計画の事前レビュー・必要な承認",
             "- [ ] 実装・既存リント",
             "- [ ] 独立レビュー・重大指摘の修正",
             "- [ ] 設計と実装の整合性確認"]
    for c in cases:
        lines.append("- [ ] " + c["id"] + " (" + LEVELS[c["level"]] + ") / " + ", ".join(c["requirements"]) + " / " + c["ref"])
    for n in plan["not_applicable"]:
        lines.append("- [ ] 適用外の根拠をレビュー: " + n["level"] + " / " + n["reason"])
    lines += ["- [ ] 既存QA・固定SHAの実証照合", "- [ ] 未確認事項と承認状態を報告", ""]
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["validate", "tasklist"])
    parser.add_argument("--spec", required=True, type=Path)
    parser.add_argument("--plan", required=True, type=Path)
    args = parser.parse_args()
    try:
        spec = json.loads(args.spec.read_text(encoding="utf-8"))
        plan = json.loads(args.plan.read_text(encoding="utf-8"))
        cases = validate(spec, plan)
        if args.command == "tasklist":
            print(render_tasklist(spec, plan))
        else:
            print(f"PASS plan: {len(spec['requirements'])} requirements, {len(cases)} cases (structure only; no tests executed)")
        return 0
    except (OSError, ValueError, TypeError, KeyError) as exc:
        print("BLOCKED: " + str(exc), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
