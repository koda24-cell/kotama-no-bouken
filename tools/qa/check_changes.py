#!/usr/bin/env python3
"""Read-only, changed-file QA. Not malware scanning or aesthetic review."""
import argparse
import hashlib
import json
import pathlib
import struct
import subprocess
import sys
import tempfile
import zipfile

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
IMAGE_TYPES = {".png", ".apng", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".tif", ".tiff"}
MAX_EXPANDED = 512 * 1024**2
MAX_FILE = 256 * 1024**2
MAX_PIXELS = 32_000_000
MAX_TOTAL_PIXELS = 128_000_000
Image.MAX_IMAGE_PIXELS = MAX_PIXELS


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def validate_glb(path):
    with path.open("rb") as f:
        magic, version, size = struct.unpack("<4sII", f.read(12))
        if magic != b"glTF" or version != 2 or size != path.stat().st_size:
            raise ValueError("GLB header/length mismatch")
        chunks = []
        while f.tell() < size:
            length, kind = struct.unpack("<I4s", f.read(8))
            if length % 4 or length > size - f.tell():
                raise ValueError("invalid GLB chunk length")
            chunks.append(kind)
            if len(chunks) == 1:
                if kind != b"JSON" or length > 32 * 1024**2:
                    raise ValueError("missing/oversized GLB JSON chunk")
                doc = json.loads(f.read(length).decode("utf-8"))
                if doc.get("asset", {}).get("version") != "2.0":
                    raise ValueError("invalid glTF asset version")
            else:
                f.seek(length, 1)
        if not chunks:
            raise ValueError("missing GLB chunks")


def validate_asset(path):
    suffix = path.suffix.lower()
    if path.stat().st_size == 0:
        raise ValueError("empty asset")
    if path.stat().st_size > MAX_FILE:
        return "not_checked_size_limit"
    if suffix in IMAGE_TYPES:
        with Image.open(path) as im:
            if im.width * im.height > MAX_PIXELS:
                return "not_checked_pixel_limit"
            im.verify()
        with Image.open(path) as im:
            total = 0
            for i in range(getattr(im, "n_frames", 1)):
                im.seek(i)
                total += im.width * im.height
                if total > MAX_TOTAL_PIXELS or i >= 500:
                    return "not_checked_frame_limit"
                im.load()
        return "decoded_image"
    if suffix == ".zip":
        with zipfile.ZipFile(path) as z:
            entries = z.infolist()
            if len(entries) > 20000 or sum(i.file_size for i in entries) > MAX_EXPANDED:
                return "not_checked_archive_limit"
            bad = z.testzip()
            if bad is not None:
                raise ValueError("ZIP CRC mismatch")
        return "zip_crc"
    if suffix == ".glb":
        validate_glb(path)
        return "glb_structure"
    return "not_checked_unsupported_format"


def check_syntax(path):
    suffix = path.suffix.lower()
    if suffix in {".js", ".mjs", ".cjs"}:
        p = subprocess.run(["node", "--check", str(path)], capture_output=True, text=True, timeout=30)
        if p.returncode:
            raise ValueError(p.stderr[:1200])
        return "node_syntax"
    if suffix == ".py":
        compile(path.read_bytes(), str(path), "exec")
        return "python_syntax"
    if suffix in {".json", ".gltf"}:
        json.loads(path.read_text(encoding="utf-8"))
        return "json_syntax"
    return None


def changed_paths(base):
    raw = subprocess.check_output(["git", "diff", "--name-only", "-z", "--diff-filter=ACMRT", base, "HEAD"], cwd=ROOT)
    return [p for p in raw.decode("utf-8", errors="surrogateescape").split("\0") if p]


def self_test():
    with tempfile.TemporaryDirectory() as tmp:
        d = pathlib.Path(tmp)
        png = d / "ok.png"
        Image.new("RGBA", (4, 4)).save(png)
        assert validate_asset(png) == "decoded_image"
        broken = d / "broken.png"
        broken.write_bytes(png.read_bytes()[:25])
        try:
            validate_asset(broken)
        except Exception:
            pass
        else:
            raise AssertionError("truncated PNG accepted")
        archive = d / "ok.zip"
        with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_STORED) as z:
            z.writestr("test.txt", b"unique_crc_payload")
        assert validate_asset(archive) == "zip_crc"
        archive.write_bytes(archive.read_bytes().replace(b"unique_crc_payload", b"broken_crc_payload"))
        try:
            validate_asset(archive)
        except Exception:
            pass
        else:
            raise AssertionError("bad CRC accepted")
        glb = d / "ok.glb"
        chunk = b'{"asset":{"version":"2.0"}}'
        chunk += b" " * (-len(chunk) % 4)
        glb.write_bytes(struct.pack("<4sII", b"glTF", 2, 20 + len(chunk)) + struct.pack("<I4s", len(chunk), b"JSON") + chunk)
        assert validate_asset(glb) == "glb_structure"
        glb.write_bytes(glb.read_bytes()[:-1])
        try:
            validate_asset(glb)
        except Exception:
            pass
        else:
            raise AssertionError("truncated GLB accepted")
        for ext, good, bad in [("js", "const a=1;", "const =;"), ("py", "x=1", "def ("), ("json", "{}", "{")]:
            p = d / ("code." + ext)
            p.write_text(good)
            assert check_syntax(p)
            p.write_text(bad)
            try:
                check_syntax(p)
            except Exception:
                pass
            else:
                raise AssertionError("invalid " + ext + " accepted")
    print("QA positive/negative fixtures passed")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base")
    parser.add_argument("--report", default="qa-output/changes.json")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return 0
    if not args.base:
        parser.error("--base is required")
    rows = []
    for name in changed_paths(args.base):
        p = ROOT / name
        ext = p.suffix.lower()
        asset = name.startswith("assets/") or ext in IMAGE_TYPES | {".zip", ".glb"}
        syntax = ext in {".js", ".mjs", ".cjs", ".py", ".json", ".gltf"}
        if not (asset or syntax):
            continue
        row = {"path": name}
        try:
            if p.is_symlink() or not p.is_file() or not p.resolve().is_relative_to(ROOT):
                raise ValueError("not a regular repository file")
            row["bytes"] = p.stat().st_size
            row["sha256"] = digest(p)
            if asset:
                row["integrity"] = validate_asset(p)
            if syntax:
                row["syntax"] = check_syntax(p)
            row["status"] = "not_checked" if row.get("integrity", "").startswith("not_checked") and not syntax else "passed"
        except Exception as e:
            row.update(status="failed", error=str(e)[:1200])
        rows.append(row)
    counts = {s: sum(r["status"] == s for r in rows) for s in ("passed", "failed", "not_checked")}
    report = ROOT / args.report
    report.parent.mkdir(parents=True, exist_ok=True)
    report.write_text(json.dumps({"counts": counts, "files": rows}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(counts))
    for row in rows:
        if row["status"] != "passed":
            print(row["status"], repr(row["path"]), row.get("error", row.get("integrity", "")))
    return int(counts["failed"] > 0)


if __name__ == "__main__":
    sys.exit(main())
