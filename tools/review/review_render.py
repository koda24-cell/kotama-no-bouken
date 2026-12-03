"""Review render automation for NOT_APPROVED candidates.

plan     : which render-jobs/<name>.json to render for a push
save     : copy verified gateway outputs into <review_dir>/<version>/ (never overwrite)
register : add or refresh the entry in docs/3d/scene-review-index.json
Used by .github/workflows/review-render.yml; `register` also works by hand.
Nothing here approves, promotes or publishes an asset.
"""
import argparse
import datetime
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

JOB_DIR = "render-jobs"
INDEX = "docs/3d/scene-review-index.json"
NAME = re.compile(r"[a-z0-9][a-z0-9-]{0,62}")
PATTERNS = {
    "script": re.compile(r"tools/[A-Za-z0-9_./-]+\.py"),
    "output_dir": re.compile(r"render-output/[A-Za-z0-9_./-]+"),
    "review_dir": re.compile(r"docs/3d/[A-Za-z0-9_./-]+"),
}
VERSION = re.compile(r"[Vv]([0-9]{1,4})")
SAVE_EXT = {".png", ".jpg", ".glb", ".blend", ".json"}
MAX_BYTES = 20_000_000
VIEW_LABELS = {"front": "正面", "side": "側面", "angle": "斜め", "top": "真上", "closeup": "近景", "back": "背面"}
ARTIFACT = "shared-blender53-NOT-APPROVED-{run}-{name}"
# Changing the automation itself re-runs every job (existing versions are kept).
AUTOMATION = {"tools/review/review_render.py", ".github/workflows/review-render.yml"}


class JobError(ValueError):
    pass


def git(root, *args):
    return subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True, encoding="utf-8")


def check_path(value, key):
    if not isinstance(value, str) or not PATTERNS[key].fullmatch(value) or ".." in value.split("/") or "//" in value:
        raise JobError(f"{key}: invalid path {value!r}")
    return value.rstrip("/")


def load_job(root, rel):
    name = Path(rel).stem
    if Path(rel).parent.as_posix() != JOB_DIR or Path(rel).suffix != ".json" or not NAME.fullmatch(name):
        raise JobError(f"job file must be {JOB_DIR}/<lowercase-name>.json: {rel}")
    data = json.loads((Path(root) / rel).read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise JobError(f"{rel}: not an object")
    job = {"name": name, **{k: check_path(data.get(k), k) for k in PATTERNS}}
    if not (Path(root) / job["script"]).is_file():
        raise JobError(f"{rel}: script not found {job['script']}")
    review = data.get("review") or {}
    rid = review.get("id", name)
    floor = review.get("floor")
    kind = review.get("kind", "asset")
    title = review.get("title")
    if not NAME.fullmatch(str(rid)) or not (isinstance(floor, int) and 1 <= floor <= 6):
        raise JobError(f"{rel}: review.id must be lowercase and review.floor 1-6")
    if kind not in ("asset", "scene") or not isinstance(title, str) or not title.strip():
        raise JobError(f"{rel}: review.kind asset|scene and review.title are required")
    job["review"] = {"id": rid, "floor": floor, "kind": kind, "title": title.strip()}
    for key in ("design", "author"):
        if isinstance(review.get(key), str) and review[key].strip():
            job["review"][key] = review[key].strip()
    return job


def changed_paths(root, before, after):
    """Paths changed by the push; None means 'unknown, consider every job'."""
    if before and set(before) != {"0"} and git(root, "cat-file", "-e", before + "^{commit}").returncode == 0:
        base = before
    else:
        mb = git(root, "merge-base", after, "origin/development")
        if mb.returncode != 0:
            return None
        base = mb.stdout.strip()
    diff = git(root, "diff", "--name-only", base, after)
    return set(diff.stdout.split()) if diff.returncode == 0 else None


def plan(root, before, after, only=None):
    paths = changed_paths(root, before, after) if not only else set()
    jobs = []
    for f in sorted((Path(root) / JOB_DIR).glob("*.json")):
        rel = f"{JOB_DIR}/{f.name}"
        job = load_job(root, rel)
        selected = job["name"] == only if only else (
            paths is None or rel in paths or job["script"] in paths or bool(paths & AUTOMATION))
        if selected:
            jobs.append({k: job[k] for k in ("name", "script", "output_dir")})
    if only and not jobs:
        raise JobError(f"unknown job: {only}")
    return jobs


def version_of(src, run_id):
    manifest = src / "manifest.json"
    if manifest.is_file():
        data = json.loads(manifest.read_text(encoding="utf-8"))
        if data.get("status", "NOT_APPROVED") != "NOT_APPROVED":
            raise JobError("manifest status must be NOT_APPROVED")
        m = VERSION.fullmatch(str(data.get("version", "")))
        if m:
            return f"v{int(m.group(1))}", f"V{int(m.group(1))}"
    return f"run-{run_id}", f"run-{run_id}"


def save_one(root, job, artifacts, run_id):
    # download-artifact puts each match in its own folder, except when the
    # pattern matched exactly one artifact: then it is extracted flat.
    nested = Path(artifacts) / ARTIFACT.format(run=run_id, name=job["name"])
    art = nested if nested.is_dir() else Path(artifacts)
    src = art / job["output_dir"]
    result = {"name": job["name"], "job": f"{JOB_DIR}/{job['name']}.json"}
    if not src.is_dir():
        return {**result, "status": "missing"}
    log = art / "qa/security/output.log"
    text = log.read_text(encoding="utf-8", errors="replace") if log.is_file() else ""
    if "Infected files: 0" not in text or " FOUND" in text:
        raise JobError(f"{job['name']}: ClamAV output scan did not report 0 infected files")
    folder, label = version_of(src, run_id)
    dst_rel = f"{job['review_dir']}/{folder}"
    result.update(dir=dst_rel, version=label)
    dst = Path(root) / dst_rel
    if dst.exists():
        return {**result, "status": "exists"}
    files = [p for p in sorted(src.rglob("*")) if p.is_file() and p.suffix.lower() in SAVE_EXT]
    for p in src.rglob("*"):
        if p.is_symlink():
            raise JobError(f"{job['name']}: symlink in output {p.name}")
    if not files:
        raise JobError(f"{job['name']}: no reviewable files in output")
    sums = []
    for p in files:
        if p.stat().st_size > MAX_BYTES:
            raise JobError(f"{job['name']}: {p.name} exceeds {MAX_BYTES} bytes")
        rel = p.relative_to(src)
        (dst / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(p, dst / rel)
        sums.append(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {rel.as_posix()}")
    (dst / "SHA256SUMS.txt").write_text("\n".join(sums) + "\n", encoding="utf-8")
    run = {"render_run_id": str(run_id), "job": result["job"], "status": "NOT_APPROVED"}
    (dst / "run.json").write_text(json.dumps(run) + "\n", encoding="utf-8")
    return {**result, "status": "saved"}


def save(root, jobs, artifacts, run_id):
    results = []
    for item in jobs:
        job = load_job(root, f"{JOB_DIR}/{item['name']}.json")
        results.append(save_one(root, job, artifacts, run_id))
    return results


def label_for(path):
    stem = path.stem
    return VIEW_LABELS.get(stem, stem.replace("_", " "))


def register(root, job, folder_rel, version, pr=None, author=None, now=None):
    """Add or refresh one review entry. Returns True when the index changed."""
    root = Path(root)
    folder = root / folder_rel
    if not folder.is_dir():
        raise JobError(f"review folder not found: {folder_rel}")
    sha = git(root, "log", "-1", "--format=%H", "--", folder_rel).stdout.strip()
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise JobError(f"commit the review folder before registering: {folder_rel}")
    images = [p for p in sorted(folder.rglob("*")) if p.suffix.lower() in (".png", ".jpg")]
    if not images:
        raise JobError(f"no review images in {folder_rel}")
    review = job["review"]
    assets = [{"label": f"GLB {p.stem}", "path": p.relative_to(root).as_posix()} for p in sorted(folder.rglob("*.glb"))]
    if (folder / "manifest.json").is_file():
        assets.append({"label": "manifest", "path": f"{folder_rel}/manifest.json"})
    assets.append({"label": "制作コード", "path": job["script"]})
    entry = {
        "id": review["id"], "version": version, "floor": review["floor"],
        "title": f"{review['title']} {version}", "author": review.get("author") or author or "unknown",
        "updated_at": now or datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "source_sha": sha, "pr": pr, "public_review": True, "approval": "NOT_APPROVED", "kind": review["kind"],
        "images": [{"path": p.relative_to(root).as_posix(), "label": label_for(p)} for p in images],
        "assets": assets,
    }
    if review.get("design"):
        entry["design"] = review["design"]
    index_path = root / INDEX
    data = json.loads(index_path.read_text(encoding="utf-8"))
    reviews = data["reviews"]
    for i, old in enumerate(reviews):
        if old.get("id") == entry["id"] and old.get("version") == version:
            if old.get("approval") != "NOT_APPROVED":
                raise JobError(f"{entry['id']} {version} is not NOT_APPROVED; leave it to the approval process")
            if pr is None and old.get("pr") is not None:
                entry["pr"] = old["pr"]
            same = {k: v for k, v in old.items() if k != "updated_at"} == {k: v for k, v in entry.items() if k != "updated_at"}
            if same:
                return False
            reviews[i] = {**old, **entry}
            break
    else:
        reviews.append(entry)
    index_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return True


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("plan")
    p.add_argument("--before", default="")
    p.add_argument("--after", required=True)
    p.add_argument("--only", default="")
    s = sub.add_parser("save")
    s.add_argument("--jobs", required=True)
    s.add_argument("--artifacts", required=True)
    s.add_argument("--run-id", required=True)
    s.add_argument("--out", required=True)
    r = sub.add_parser("register", help="register one committed review folder by hand")
    r.add_argument("--job", required=True, help="render-jobs/<name>.json")
    r.add_argument("--dir", required=True)
    r.add_argument("--version", required=True)
    r.add_argument("--pr", type=int)
    r.add_argument("--author")
    rr = sub.add_parser("register-results")
    rr.add_argument("--results", required=True)
    rr.add_argument("--pr", type=int)
    rr.add_argument("--author")
    sm = sub.add_parser("summary")
    sm.add_argument("--results", required=True)
    a = ap.parse_args(argv)
    root = Path(".")
    try:
        if a.cmd == "plan":
            print("jobs=" + json.dumps(plan(root, a.before, a.after, a.only or None), separators=(",", ":")))
        elif a.cmd == "save":
            results = save(root, json.loads(a.jobs), a.artifacts, a.run_id)
            Path(a.out).write_text(json.dumps(results, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
            for res in results:
                print(res["name"], res["status"], res.get("dir", ""))
        elif a.cmd == "register":
            changed = register(root, load_job(root, a.job), a.dir.rstrip("/"), a.version, a.pr, a.author)
            print("registered" if changed else "unchanged", a.dir)
        elif a.cmd == "register-results":
            for res in json.loads(Path(a.results).read_text(encoding="utf-8")):
                if res["status"] in ("saved", "exists"):
                    changed = register(root, load_job(root, res["job"]), res["dir"], res["version"], a.pr, a.author)
                    print("registered" if changed else "unchanged", res["dir"])
        elif a.cmd == "summary":
            results = json.loads(Path(a.results).read_text(encoding="utf-8"))
            print("| job | status | saved to |\n|---|---|---|")
            for res in results:
                print(f"| {res['name']} | {res['status']} | {res.get('dir', '-')} |")
            if any(res["status"] == "missing" for res in results):
                return 1
    except (JobError, json.JSONDecodeError, OSError, KeyError) as exc:
        print(f"BLOCKED: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
