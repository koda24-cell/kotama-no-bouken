#!/usr/bin/env python3
"""Advisory RGB comparison of matching UI PNG captures; local only.
Pixel comparison adapted from PR #907. Never approves visual quality.
"""
import argparse
import json
from pathlib import Path
import tempfile

from PIL import Image, ImageChops

SCREENS = ("home", "formation", "shop", "training", "settings", "compendium", "achievements")
VIEWPORTS = ("1920x1080", "844x390")
EXPECTED = [f"{size}-{screen}.png" for size in VIEWPORTS for screen in SCREENS]


def compare_image(before, after):
    if not before.is_file() or not after.is_file():
        return {"status": "not_checked_missing_capture"}
    try:
        with Image.open(before) as a, Image.open(after) as b:
            for im in (a, b):
                if im.format != "PNG" or im.width * im.height > 16_000_000:
                    return {"status": "not_checked_unsupported_capture"}
                im.load()
            if a.size != b.size:
                return {"status": "size_changed", "before": list(a.size), "after": list(b.size)}
            # Composite transparency on the same neutral background.
            def rgb(im):
                rgba = im.convert("RGBA")
                return Image.alpha_composite(Image.new("RGBA", im.size, "black"), rgba).convert("RGB")
            channels = ImageChops.difference(rgb(a), rgb(b)).split()
            mask = ImageChops.lighter(ImageChops.lighter(channels[0], channels[1]), channels[2]).point(
                lambda p: 255 if p > 20 else 0)
            count = mask.histogram()[255]
            return {"status": "changed" if count else "unchanged",
                    "pixels_over_20": count, "changed_percent": round(100 * count / (a.width * a.height), 4),
                    "bounding_box": mask.getbbox()}
    except (OSError, ValueError, Image.DecompressionBombError):
        return {"status": "not_checked_invalid_capture"}


def compare_sets(before, after):
    rows = [{"screen": name, **compare_image(before / name, after / name)} for name in EXPECTED]
    compared = sum(row["status"] in ("changed", "unchanged") for row in rows)
    return {"status": "compared" if compared == len(rows) else "incomplete",
            "expected": len(rows), "compared": compared, "screens": rows,
            "note": "Advisory only; same viewport and state required. No automatic quality approval."}


def compare_demo(directory):
    rows = []
    for size in VIEWPORTS:
        before = directory / f"{size}-demo-before.png"
        fault = compare_image(before, directory / f"{size}-demo-fault.png")
        restored = compare_image(before, directory / f"{size}-demo-restored.png")
        passed = (fault.get("changed_percent", -1) >= 1.0
                  and 0 <= restored.get("changed_percent", -1) <= 1.0
                  and fault.get("changed_percent", 0) > restored.get("changed_percent", 0))
        rows.append({"viewport": size, "fault": fault, "restored": restored,
                     "status": "passed" if passed else "failed"})
    return {"status": "passed" if all(r["status"] == "passed" for r in rows) else "failed",
            "rows": rows, "note": "Real browser, deliberate temporary opacity fault; not an autonomous AI fix."}


def self_test():
    with tempfile.TemporaryDirectory() as tmp:
        a, b = Path(tmp) / "a.png", Path(tmp) / "b.png"
        im = Image.new("RGB", (10, 10))
        im.save(a)
        im.save(b)
        assert compare_image(a, b)["status"] == "unchanged"
        im.putpixel((2, 3), (255, 0, 0))
        im.save(b)
        result = compare_image(a, b)
        assert result["pixels_over_20"] == 1 and result["bounding_box"] == (2, 3, 3, 4)
        assert result["changed_percent"] == 1.0
        Image.new("RGB", (9, 10)).save(b)
        assert compare_image(a, b)["status"] == "size_changed"
        assert compare_image(a, Path(tmp) / "missing.png")["status"] == "not_checked_missing_capture"
        b.write_bytes(b"not a PNG")
        assert compare_image(a, b)["status"] == "not_checked_invalid_capture"
        assert compare_sets(Path(tmp), Path(tmp))["compared"] == 0
        assert len(EXPECTED) == 14
    print("UI visual comparison fixtures: passed (6 cases)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--demo", type=Path, help="Compare actual before/fault/restored button captures")
    parser.add_argument("--before", type=Path)
    parser.add_argument("--after", type=Path)
    parser.add_argument("--require-complete", action="store_true",
                        help="Fail on missing/invalid/different-size captures, not visual differences")
    args = parser.parse_args()
    if args.self_test:
        self_test()
    elif args.demo is not None:
        report = compare_demo(args.demo)
        print(json.dumps(report, ensure_ascii=False, indent=2))
        if report["status"] != "passed":
            raise SystemExit(2)
    else:
        if args.before is None or args.after is None:
            parser.error("--before and --after are required")
        report = compare_sets(args.before, args.after)
        print(json.dumps(report, ensure_ascii=False, indent=2))
        if args.require_complete and report["status"] != "compared":
            raise SystemExit(2)
