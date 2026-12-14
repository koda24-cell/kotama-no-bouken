"""Check a restored directory against a trusted inventory_scan.py CSV."""
import argparse
import csv
import hashlib
from pathlib import Path


def verify(root, manifest):
    seen = set()
    with manifest.open(encoding="utf-8", newline="") as stream:
        rows = csv.DictReader(stream, strict=True)
        if rows.fieldnames != ["path", "bytes", "sha256", "static_findings"]:
            raise ValueError("Unexpected inventory header")
        for row in rows:
            name = row["path"]
            rel = Path(name)
            if (not rel.parts or rel.anchor or ".." in rel.parts or rel.as_posix() != name
                    or "\\" in name or name in seen or None in row or None in row.values()):
                raise ValueError(f"Invalid inventory row {rows.line_num}")
            seen.add(name)
            path = root
            for part in rel.parts:
                path /= part
                if path.is_symlink():
                    raise ValueError(f"Symlink: {name!r}")
            if not path.is_file() or str(path.stat().st_size) != row["bytes"]:
                raise ValueError(f"Missing or size mismatch: {name!r}")
            digest = hashlib.sha256()
            with path.open("rb") as source:
                for block in iter(lambda: source.read(1024 * 1024), b""):
                    digest.update(block)
            if digest.hexdigest() != row["sha256"]:
                raise ValueError(f"SHA256 mismatch: {name!r}")
    if not seen:
        raise ValueError("Empty inventory")
    return len(seen)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("manifest", type=Path)
    args = parser.parse_args()
    try:
        print("Verified files:", verify(args.root, args.manifest))
    except (OSError, csv.Error, ValueError) as exc:
        parser.error(str(exc))
