#!/usr/bin/env python3
"""Compare base/head runtime references and UI screenshots. No publishing or AI."""
import argparse
import importlib.util
import json
import pathlib
import tempfile

from PIL import Image, ImageChops

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "qa-output"


def write(name, payload):
    OUT.mkdir(exist_ok=True)
    (OUT / name).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def scanner():
    path = ROOT / "tools/cloudflare-preview/build_runtime_bundle.py"
    spec = importlib.util.spec_from_file_location("runtime_scan", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def pairs(missing):
    return {(target, source) for target, sources in missing.items() for source in sources}


def ref_delta(old, new):
    before, after = pairs(old), pairs(new)
    return {
        "before_count": len(before), "after_count": len(after),
        "new_count": len(after - before), "resolved_count": len(before - after),
        "new": [{"target": t, "source": s} for t, s in sorted(after - before)][:100],
        "status": "review_required" if after - before else "no_new_static_missing",
        "note": "Heuristic only; dynamic paths may be missed. New findings require review, not automatic failure."
    }


def references(base):
    scan = scanner().scan
    old, new = scan(str(base)), scan(str(ROOT))
    result = ref_delta(old[1], new[1])
    write("references.json", result)
    print("Reference comparison:", result["status"], "new", result["new_count"], "resolved", result["resolved_count"])


def compare_image(before, after):
    with Image.open(before) as a, Image.open(after) as b:
        a, b = a.convert("RGB"), b.convert("RGB")
        if a.size != b.size:
            return {"status": "size_changed", "before": list(a.size), "after": list(b.size)}
        channels = ImageChops.difference(a, b).split()
        mask = ImageChops.lighter(ImageChops.lighter(channels[0], channels[1]), channels[2]).point(lambda p: 255 if p > 20 else 0)
        count = mask.histogram()[255]
        return {"status": "changed" if count else "unchanged", "pixels_over_20": count,
                "changed_percent": round(100 * count / (a.width * a.height), 4),
                "bounding_box": mask.getbbox()}


def visual(before, after):
    expected = {f"{w}x{h}-{screen}.png" for w,h in [(1366,768),(844,390)]
                for screen in ["home","formation","shop","training","settings","compendium","achievements"]}
    rows = []
    for name in sorted(expected):
        a, b = before / name, after / name
        row = {"screen": name}
        if not a.is_file() or not b.is_file():
            row["status"] = "not_checked_missing_capture"
        else:
            row.update(compare_image(a, b))
        rows.append(row)
    incomplete = sum(r["status"].startswith("not_checked") for r in rows)
    result = {"status": "incomplete" if incomplete else "compared",
              "expected": len(rows), "incomplete": incomplete, "screens": rows,
              "note": "Pixel differences are evidence for review, not proof of a defect or quality. Captures stay on runner."}
    write("visual-delta.json", result)
    print("Visual comparison:", result["status"], len(rows)-incomplete, "/", len(rows))


def self_test():
    d = ref_delta({"a": {"x"}}, {"a": {"x"}, "b": {"y"}})
    assert d["new_count"] == 1 and d["resolved_count"] == 0
    assert ref_delta({"a": {"x"}}, {})["resolved_count"] == 1
    with tempfile.TemporaryDirectory() as tmp:
        a, b = pathlib.Path(tmp)/"a.png", pathlib.Path(tmp)/"b.png"
        im = Image.new("RGB", (10,10))
        im.save(a); im.save(b)
        assert compare_image(a,b)["status"] == "unchanged"
        im.putpixel((2,3),(255,0,0)); im.save(b)
        d = compare_image(a,b)
        assert d["pixels_over_20"] == 1 and d["bounding_box"] == (2,3,3,4)
        Image.new("RGB",(9,10)).save(b)
        assert compare_image(a,b)["status"] == "size_changed"
    print("Reference and pixel-delta fixtures passed")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("mode", choices=["self-test","references","visual"])
    p.add_argument("--base", type=pathlib.Path)
    p.add_argument("--before", type=pathlib.Path)
    p.add_argument("--after", type=pathlib.Path)
    a = p.parse_args()
    if a.mode == "self-test": self_test()
    elif a.mode == "references": references(a.base)
    else: visual(a.before,a.after)
