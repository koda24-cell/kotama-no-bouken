#!/usr/bin/env python3
"""Summarize existing structured QA reports; no log or secret upload."""
import json
import os
import pathlib
import re
import sys

OUT = pathlib.Path("qa-output")
PATTERNS = [
    ("memory_limit", r"out of memory|heap limit|memoryerror|oomkilled"),
    ("network", r"econnreset|econnrefused|enotfound|err_name_not_resolved|connection reset|fetch failed|503 service unavailable"),
    ("missing_file", r"no such file|enoent|file not found|missing.*file|module not found|cannot find module"),
    ("syntax", r"syntaxerror|syntax error|unexpected token|invalid syntax"),
    ("corrupt_file", r"crc mismatch|truncated|broken data stream|invalid glb|header/length mismatch|cannot identify image"),
    ("timeout", r"timeout|timed out|time limit"),
    ("ui_action", r"intercepts pointer|not visible|not enabled|strict mode violation|assertionerror|expected .* received"),
]


def classify(message):
    for label, pattern in PATTERNS:
        if re.search(pattern, message, re.I):
            return label
    return "unknown"


def read(name):
    try:
        return json.loads((OUT/name).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def main():
    if "--self-test" in sys.argv:
        for text, want in [
            ("JavaScript heap out of memory","memory_limit"), ("ECONNRESET","network"),
            ("ENOENT","missing_file"), ("SyntaxError: invalid syntax","syntax"),
            ("ZIP CRC mismatch","corrupt_file"), ("Timeout 5000ms","timeout"),
            ("element intercepts pointer events","ui_action"), ("unexpected condition","unknown")]:
            assert classify(text) == want
        print("Triage fixtures passed")
        return
    findings = []
    changes = read("changes.json")
    buttons = read("buttons.json")
    refs = read("references.json")
    visual = read("visual-delta.json")
    for row in (changes or {}).get("files",[]):
        if row.get("status") == "failed":
            findings.append({"stage":"file","path":row.get("path"),"category":classify(row.get("error",""))})
        elif row.get("status") == "not_checked":
            findings.append({"stage":"file","path":row.get("path"),"category":"not_checked"})
    for row in buttons or []:
        if row.get("status") != "passed":
            findings.append({"stage":"browser","viewport":row.get("viewport"),
                             "category":classify(row.get("failure","")),
                             "last_successful_action":(row.get("actions") or [None])[-1]})
        for err in row.get("errors",[]):
            findings.append({"stage":"browser_runtime","viewport":row.get("viewport"),"category":classify(err)})
    steps = {k.removeprefix("QA_STEP_").lower():v for k,v in os.environ.items() if k.startswith("QA_STEP_")}
    for stage,status in sorted(steps.items()):
        if status == "failure":
            findings.append({"stage":stage,"category":"step_failed_check_actions_log"})
    if refs and refs.get("new_count"):
        findings.append({"stage":"references","category":"new_static_missing","count":refs["new_count"]})
    if visual and visual.get("incomplete"):
        findings.append({"stage":"visual","category":"incomplete_comparison","count":visual["incomplete"]})
    summary = {"job_status_at_summary":os.environ.get("QA_JOB_STATUS","unknown"),
               "steps":steps,"findings":findings[:100],"finding_count":len(findings),
               "reference_new_count":refs.get("new_count") if refs else None,
               "visual_compared":visual.get("expected",0)-visual.get("incomplete",0) if visual else None,
               "note":"Categories are candidates, not root-cause proof. Unknown or failed steps need human/AI review."}
    OUT.mkdir(exist_ok=True)
    (OUT/"triage.json").write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding="utf-8")
    with open(os.environ.get("GITHUB_STEP_SUMMARY",os.devnull),"a",encoding="utf-8") as f:
        f.write("## Lightweight QA triage\n\n")
        f.write(f"- Findings: {len(findings)}\n- New static missing: {summary['reference_new_count']}\n- Visual pairs compared: {summary['visual_compared']}\n")
        f.write("- See lightweight-qa-results JSON. Classifications are hints, not verified causes.\n")
    print("Triage findings:",len(findings))


if __name__ == "__main__":
    main()
