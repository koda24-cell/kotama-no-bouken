"""Read-only production inventory; optionally add existing items to a private Project."""
import argparse
import datetime as dt
import json
import os
import re
import subprocess
import sys

OWNER = "koda24-cell"
LIMIT = 1000
PROJECT_LIMIT = 1000

def gh(*args):
    env = dict(os.environ, GH_PROMPT_DISABLED="1", GH_HOST="github.com", GH_NO_UPDATE_NOTIFIER="1")
    result = subprocess.run(["gh", *args], capture_output=True, encoding="utf-8",
                            env=env, timeout=90, check=False)
    if result.returncode:
        # Do not print subprocess stderr or credentials.
        raise RuntimeError("GitHub CLI failed: " + " ".join(args[:2]))
    return json.loads(result.stdout)

def checked_repo(repo):
    if not re.fullmatch(r"koda24-cell/[A-Za-z0-9_.-]+", repo):
        raise ValueError("Specify an authorized koda24-cell repository")
    return repo

def ci_state(checks):
    if not checks:
        return "not_checked"
    values = [str(x.get("conclusion") or x.get("state") or x.get("status") or "").upper()
              for x in checks]
    if any(v in {"FAILURE", "ERROR", "TIMED_OUT", "CANCELLED", "ACTION_REQUIRED", "STARTUP_FAILURE"} for v in values):
        return "failed"
    if any(v in {"PENDING", "QUEUED", "IN_PROGRESS", "WAITING", "REQUESTED", "EXPECTED"} for v in values):
        return "pending"
    if all(v == "SUCCESS" for v in values):
        return "reported_success"
    return "not_checked"

def inventory(repos, run=gh):
    items, runs = {}, []
    for repo in dict.fromkeys(map(checked_repo, repos)):
        for kind, fields in (
            ("pr", "number,title,url,isDraft,updatedAt,headRefName,baseRefName,reviewDecision,statusCheckRollup"),
            ("issue", "number,title,url,updatedAt,labels,assignees"),
        ):
            rows = run(kind, "list", "-R", repo, "--state", "open", "--limit", str(LIMIT), "--json", fields)
            if not isinstance(rows, list) or len(rows) >= LIMIT:
                raise RuntimeError("Inventory possibly truncated; no writes")
            for row in rows:
                url = row["url"]
                path = "pull" if kind == "pr" else "issues"
                if url != f"https://github.com/{repo}/{path}/{row['number']}":
                    raise RuntimeError("Unexpected item URL")
                state = "draft" if row.get("isDraft") else "open"
                items[url] = {"repo": repo, "kind": kind, "url": url, "title": row["title"],
                              "updated_at": row["updatedAt"], "state": state,
                              "ci": ci_state(row.get("statusCheckRollup")),
                              "review": row.get("reviewDecision") or "not_checked",
                              "head": row.get("headRefName"), "base": row.get("baseRefName")}
        recent = run("run", "list", "-R", repo, "--limit", "20", "--json",
                     "databaseId,workflowName,status,conclusion,url,headSha,updatedAt")
        if not isinstance(recent, list):
            raise RuntimeError("Unexpected Actions result")
        runs.extend(dict(row, repo=repo) for row in recent)
    return {"observed_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            "items": list(items.values()), "recent_runs": runs,
            "notes": "Open items only; recent runs limited to 20/repo. CI is not human approval or deployment. AI activity unknown."}

def private_project(number, run=gh):
    p = run("project", "view", str(number), "--owner", OWNER, "--format", "json")
    if (p.get("public") is not False or p.get("closed") is not False
            or p.get("owner", {}).get("login") != OWNER or p.get("number") != number):
        raise RuntimeError("Private open project identity not verified")
    return p

def planned_additions(number, items, run=gh):
    private_project(number, run)
    data = run("project", "item-list", str(number), "--owner", OWNER, "--limit", str(PROJECT_LIMIT), "--format", "json")
    rows = data.get("items")
    if not isinstance(rows, list) or data.get("totalCount") != len(rows) or len(rows) >= PROJECT_LIMIT:
        raise RuntimeError("Project items possibly truncated; no writes")
    existing = set()
    for row in rows:
        content = row.get("content") or {}
        if content.get("url"):
            existing.add(content["url"])
        elif content.get("type") != "DraftIssue":
            raise RuntimeError("Project contains inaccessible or unknown item; no writes")
    pending = sorted({row["url"] for row in items} - existing)
    if len(rows) + len(pending) >= PROJECT_LIMIT:
        raise RuntimeError("Projected board size exceeds safe inventory limit; no writes")
    return pending

def main(argv=None, run=gh):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--repo", action="append", required=True)
    p.add_argument("--project", type=int)
    p.add_argument("--apply", action="store_true")
    args = p.parse_args(argv)
    if args.apply and not args.project:
        p.error("--apply requires an explicitly selected private --project")
    if args.project is not None and args.project <= 0:
        p.error("Project number must be positive")
    data = inventory(args.repo, run)
    if args.project:
        pending = planned_additions(args.project, data["items"], run)
        data["planned_additions"] = pending
        if args.apply:
            # Serial additions only. Recheck visibility before each write.
            for url in pending:
                private_project(args.project, run)
                run("project", "item-add", str(args.project), "--owner", OWNER,
                    "--url", url, "--format", "json")
            remaining = planned_additions(args.project, data["items"], run)
            if remaining:
                raise RuntimeError("Sync incomplete; inspect before retrying")
            data["added_count"] = len(pending)
    print(json.dumps(data, ensure_ascii=True, indent=2))
    return 0

if __name__ == "__main__":
    try:
        sys.exit(main())
    except (RuntimeError, ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError) as exc:
        print("Stopped; inspect project before retrying: " + type(exc).__name__, file=sys.stderr)
        sys.exit(1)
