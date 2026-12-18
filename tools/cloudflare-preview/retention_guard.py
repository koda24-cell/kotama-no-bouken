"""Guard the existing private preview deployment; never delete deployments."""
import argparse
import json
import re
import time
from pathlib import Path

import pages_gate as pg

# Cloudflare keeps the 100 most recent deployments. Stop before an upload
# could push ANY existing deployment outside that guaranteed retained set.
MAX_BEFORE_UPLOAD = 99
BRANCH = "probe-20261127"


def inventory():
    project = pg.project()
    if project.get("production_branch") != BRANCH:
        raise ValueError("unexpected private preview project branch")
    rows = pg.deployments()
    ids = [d["id"] for d in rows]
    before = (project.get("canonical_deployment") or {}).get("id")
    if not before or before not in ids or len(ids) != len(set(ids)):
        raise ValueError("incomplete or inconsistent deployment inventory")
    return before, {d["id"]: d for d in rows}


def snapshot():
    canonical, rows = inventory()
    if not 1 <= len(rows) <= MAX_BEFORE_UPLOAD:
        raise ValueError("retention limit: upload blocked to preserve every existing deployment")
    if not all(pg.is_protected(dep) for dep in rows.values()):
        raise ValueError("non-protected deployment in inventory; stop without deleting anything")
    return {"canonical": canonical, "ids": sorted(rows)}


def belongs_to_run(dep, sha, run):
    meta = (dep.get("deployment_trigger") or {}).get("metadata") or {}
    return (meta.get("commit_hash") == sha
            and pg.is_protected(dep)
            and (meta.get("commit_message") or "").endswith(" run=" + run))


def verify(saved, sha, run):
    canonical, rows = inventory()
    prior = set(saved["ids"])
    if not prior <= rows.keys():
        raise ValueError("one or more existing deployments missing; stop and investigate")
    if set(rows) - prior != {canonical} or canonical == saved["canonical"]:
        raise ValueError("unexpected deployment inventory change")
    if not belongs_to_run(rows[canonical], sha, run):
        raise ValueError("canonical deployment does not belong to this exact run/source")
    if (rows[canonical].get("latest_stage") or {}).get("status") != "success":
        raise ValueError("new deployment not successful")
    return canonical, len(prior), len(rows)


def rollback(before, sha, run):
    canonical, rows = inventory()
    if canonical == before:
        return "Fixed URL already points to previous deployment; no mutation."
    if before not in rows or not pg.is_protected(rows[before]):
        raise ValueError("previous protected deployment unavailable")
    if not belongs_to_run(rows[canonical], sha, run):
        raise ValueError("canonical changed outside this run; refusing to roll back another deployment")
    pg.api("POST", f"/deployments/{before}/rollback")
    for delay in (0, 5, 5, 5):
        if delay:
            time.sleep(delay)
        current, after_rows = inventory()
        if current == before and set(rows) <= after_rows.keys():
            return "Fixed URL rolled back; all deployments retained."
    raise ValueError("rollback retention/canonical verification failed")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=("snapshot", "verify", "rollback"))
    parser.add_argument("value")
    parser.add_argument("--sha")
    parser.add_argument("--run")
    args = parser.parse_args()
    if args.command != "snapshot" and (
        not re.fullmatch(r"[0-9a-f]{40}", args.sha or "") or not re.fullmatch(r"[0-9]+", args.run or "")
    ):
        parser.error("exact source SHA and numeric run ID required")
    try:
        if args.command == "snapshot":
            saved = snapshot()
            Path(args.value).write_text(json.dumps(saved), encoding="utf-8")
            pg.summary(f"Retention preflight: {len(saved['ids'])} existing deployments; no deletion permitted.")
            print(saved["canonical"])
        elif args.command == "verify":
            saved = json.loads(Path(args.value).read_text(encoding="utf-8"))
            after, retained, total = verify(saved, args.sha, args.run)
            pg.summary(f"Retention PASS: all {retained} existing deployments retained, now {total}.")
            print(f"Retention PASS: all {retained} existing deployments retained, now {total}. Canonical {after[:8]}.")
        else:
            message = rollback(args.value, args.sha, args.run)
            pg.summary(message)
            print(message)
    except (ValueError, KeyError, OSError) as error:
        pg.die(str(error))


if __name__ == "__main__":
    main()
