#!/usr/bin/env python3
"""Overlay a private, unpublished playtest (stored in a private repository) onto
the preview working tree. Used only by the protected Cloudflare preview; nothing
is committed or pushed. On any problem every change is undone; finish stops the deployment
because a normal-game V4 save must never be served an incompatible layout.

  private_overlay.py apply  <tree> <private_dir> <state.json>
  private_overlay.py finish <tree> <site_dir> <state.json> <bundle_report.json>

<private_dir> must contain MANIFEST.json ({"files":[{"path","bytes","sha256"}]})
and the files it lists. The overlay:
  1. verifies every file against MANIFEST (size + SHA256)
  2. copies NEW runtime files (field/, css/, assets/) - never overwrites tree files
  3. applies the overlay's *_core.patch hunk-by-hunk by content (anchors must be
     unique), so it works on a newer development than the patch was made on
  4. derives a playtest page from the existing V3 playtest page
`finish` copies the overlay files into the deploy directory and removes their
names from the public bundle report. Public logs only ever show counts.
"""
import hashlib, json, os, re, shutil, sys
import normal_f3_integration
import f3_normal_qa_entry

RUNTIME_ROOTS = ("field/", "css/", "assets/")
NEVER_COPY = {"index.html", "field.js", "field/field-3d-view.js"}
V3_PAGE = "preview/f3-city-v3-playtest.html"
V4_PAGE = "preview/f3-ruins-v4-playtest.html"


def summary(line):
    p = os.environ.get("GITHUB_STEP_SUMMARY")
    if p:
        open(p, "a").write(line + "\n")
    print(line)


def sha(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


def parse_patch(text):
    """-> {file: [hunk_lines]} with hunk lines kept as (' '|'-'|'+', text)."""
    files, cur, hunk = {}, None, None
    for line in text.splitlines():
        if line.startswith("+++ b/"):
            cur = line[6:]
            files[cur] = []
        elif line.startswith("@@") and cur:
            hunk = []
            files[cur].append(hunk)
        elif hunk is not None and line[:1] in (" ", "-", "+") and not line.startswith(("---", "+++")):
            hunk.append((line[0], line[1:]))
    return files


def apply_hunks(src, hunks):
    lines = src.split("\n")
    for hunk in hunks:
        old = [t for k, t in hunk if k in (" ", "-")]
        new = [t for k, t in hunk if k in (" ", "+")]
        # match the whole hunk; if context drifted, match only the changed core
        n = len(old)
        hits = [i for i in range(len(lines) - n + 1) if lines[i:i + n] == old]
        if len(hits) != 1:
            # trim unchanged context and retry with the smallest changed window
            first = next(i for i, (k, _) in enumerate(hunk) if k != " ")
            last = len(hunk) - next(i for i, (k, _) in enumerate(reversed(hunk)) if k != " ")
            core = hunk[max(0, first - 1):min(len(hunk), last + 1)]
            old = [t for k, t in core if k in (" ", "-")]
            new = [t for k, t in core if k in (" ", "+")]
            n = len(old)
            hits = [i for i in range(len(lines) - n + 1) if lines[i:i + n] == old]
            if len(hits) != 1:
                # pure insertion after a unique anchor line?
                if all(k != "-" for k, _ in core) and core and core[0][0] == " ":
                    anchor = core[0][1]
                    hits = [i for i, l in enumerate(lines) if l == anchor]
                    if len(hits) == 1:
                        lines[hits[0] + 1:hits[0] + 1] = [t for k, t in core[1:] if k == "+"]
                        continue
                    # anchor drifted (e.g. version query changed): try a line with the same file reference
                    m = re.search(r'(?:src|href)="(\./[^"?]+)', anchor)
                    if m:
                        hits = [i for i, l in enumerate(lines) if m.group(1) in l]
                        if len(hits) == 1:
                            lines[hits[0] + 1:hits[0] + 1] = [t for k, t in core[1:] if k == "+"]
                            continue
                # Preserve unrelated neighbouring script version changes.
                # Only a unique exact old line and a query-version-only edit are accepted.
                removed = [t for k, t in hunk if k == "-"]
                added = [t for k, t in hunk if k == "+"]
                version = re.compile(r'^(\s*<script\s+src="\./[^"?]+\.js\?v=)[A-Za-z0-9._-]+("[^>]*></script>\s*)$')
                if len(removed) == len(added) == 1:
                    before, after = version.fullmatch(removed[0]), version.fullmatch(added[0])
                    matches = [i for i, line in enumerate(lines) if line == removed[0]]
                    if before and after and before.groups() == after.groups() and len(matches) == 1:
                        lines[matches[0]] = added[0]
                        continue
                raise ValueError("hunk anchor not unique or not found")
        i = hits[0]
        lines[i:i + n] = new
    return "\n".join(lines)


def cmd_apply(tree, private, state_path):
    state = {"ok": False, "copied": [], "modified": {}, "reason": ""}
    backups = {}
    try:
        man = json.load(open(os.path.join(private, "MANIFEST.json")))
        revision = man.get("revision")
        if not isinstance(revision, str) or not re.fullmatch(r"[A-Za-z0-9._-]{1,64}", revision):
            raise ValueError("private map revision missing or invalid")
        files = man["files"]
        for f in files:
            p = os.path.join(private, f["path"])
            if not os.path.isfile(p) or os.path.getsize(p) != f["bytes"] or sha(p) != f["sha256"]:
                raise ValueError("private file failed MANIFEST verification")
        patches = [f["path"] for f in files if f["path"].endswith("_core.patch")]
        if len(patches) != 1:
            raise ValueError("expected exactly one *_core.patch")
        for f in files:
            rel = f["path"]
            if not rel.startswith(RUNTIME_ROOTS) or rel in NEVER_COPY:
                continue
            dst = os.path.join(tree, rel)
            if os.path.exists(dst):
                if sha(dst) != f["sha256"]:
                    raise ValueError("overlay file would overwrite a different tree file")
                continue
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy2(os.path.join(private, rel), dst)
            state["copied"].append(rel)
        for rel, hunks in parse_patch(open(os.path.join(private, patches[0])).read()).items():
            dst = os.path.join(tree, rel)
            src = open(dst, encoding="utf-8").read()
            backups[rel] = src
            open(dst, "w", encoding="utf-8").write(apply_hunks(src, hunks))
            state["modified"][rel] = True
        v3 = os.path.join(tree, V3_PAGE)
        if not os.path.isfile(v3):
            raise ValueError("V3 playtest page (template) not present in preview tree")
        page = open(v3, encoding="utf-8").read()
        reps = [("field/f3-city-v3-playtest-entry.js", "field/f3-ruins-v4-playtest-entry.js"),
                ("立体迷宮 V3 改修試験版", f"V4 試験版（正式採用前・{revision}）"),
                ("info?.industrialAssets?.sourceHashesVerified&&info?.placed", "w.KotamaRuinsV4Ready===true")]
        for a, b in reps:
            if a not in page:
                raise ValueError("V3 playtest page template changed; review required")
            page = page.replace(a, b)
        open(os.path.join(tree, V4_PAGE), "w", encoding="utf-8").write(page)
        state["copied"].append(V4_PAGE)
        normal_f3_integration.install(tree, backups, state)
        f3_normal_qa_entry.install(tree, state)
        state["map_revision"] = revision
        state["ok"] = True
        summary(f"Private overlay: applied ({len(state['copied'])} files added, {len(state['modified'])} files patched). Names withheld.")
    except Exception as e:  # undo everything; deploy without the overlay
        for rel in state["copied"]:
            try:
                os.remove(os.path.join(tree, rel))
            except OSError:
                pass
        for rel, src in backups.items():
            open(os.path.join(tree, rel), "w", encoding="utf-8").write(src)
        state = {"ok": False, "copied": [], "modified": {}, "reason": type(e).__name__ + ": " + str(e)}
        summary("Private overlay: SKIPPED — " + state["reason"])
    json.dump(state, open(state_path, "w"))


def cmd_finish(tree, site, state_path, report_path):
    state = json.load(open(state_path))
    if not state.get("ok"):
        raise RuntimeError("Protected normal V4 integration unavailable; deployment stopped to preserve versioned saves")
    for rel in state["copied"]:
        dst = os.path.join(site, rel)
        if not os.path.exists(dst):
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy2(os.path.join(tree, rel), dst)
    private = set(state["copied"])
    r = json.load(open(report_path))
    r["files"] = [f for f in r["files"] if f["path"] not in private]
    r["largest"] = [f for f in r.get("largest", []) if f["path"] not in private]
    for k in ("missing_references", "denied_references_not_copied", "resolved_via_directory_constant",
              "included_directories", "directories_too_large_not_included"):
        if isinstance(r.get(k), dict):
            r[k] = {p: v for p, v in r[k].items()
                    if p not in private and "ruins_v4" not in p and "ruins-v4" not in p and "f3v4" not in p}
    r["private_overlay_files"] = len(private)
    json.dump(r, open(report_path, "w"), ensure_ascii=False, indent=1)
    summary(f"Private overlay: {len(private)} files shipped in the protected deployment.")


if __name__ == "__main__":
    if sys.argv[1] == "apply":
        cmd_apply(*sys.argv[2:5])
    elif sys.argv[1] == "finish":
        cmd_finish(*sys.argv[2:6])

