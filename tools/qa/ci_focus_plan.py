"""Conservative advisory plan; never a merge gate or proof of passing CI."""
import argparse
import json
import re
import subprocess

TARGET = b"tools/test-image-lifetime-browser.mjs"


def classify(raw):
    # --name-status -z --no-renames: status and pathname are separate fields.
    if raw == b"M\0" + TARGET + b"\0":
        return "focused_browser"
    return "full_pr_required"


def plan(base, head):
    if not all(re.fullmatch(r"[0-9a-f]{40}", ref) and ref != "0" * 40
               for ref in (base, head)):
        return "full_pr_required"
    try:
        subprocess.run(["git", "merge-base", "--is-ancestor", base, head],
                       check=True, stdout=subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL, timeout=30)
        raw = subprocess.check_output(
            ["git", "diff", "--name-status", "-z", "--no-renames", base, head, "--"],
            stderr=subprocess.DEVNULL, timeout=30)
        return classify(raw)
    except (OSError, subprocess.SubprocessError):
        return "full_pr_required"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True)
    parser.add_argument("--head", required=True)
    args = parser.parse_args()
    print(json.dumps({"plan": plan(args.base, args.head),
                      "final_pr_ci_required": True,
                      "status": "advisory_only"}))


if __name__ == "__main__":
    main()
