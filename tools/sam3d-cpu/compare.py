"""Blender-side comparison of real, hash-checked render receipts. No aesthetic score."""
import argparse, hashlib, json, sys
from pathlib import Path
import bpy
import numpy as np

def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def load_review(d, expected):
    m=json.loads((d/"review.json").read_text())
    if m.get("mode")!=expected or m.get("approval")!="NOT_APPROVED":
        raise ValueError("incorrect review provenance")
    for name in ("front.png","side.png","back.png","angle.png","candidate.glb","base_color.png"):
        if digest(d/name)!=m["files"][name]["sha256"]:
            raise ValueError("review file changed: "+name)
    return m
def pixels(p):
    img=bpy.data.images.load(str(p),check_existing=False)
    a=np.empty(len(img.pixels),dtype=np.float32)
    img.pixels.foreach_get(a)
    result=a.reshape(img.size[1],img.size[0],4)
    bpy.data.images.remove(img)
    return result
def compare(a,b):
    if a.shape!=b.shape: raise ValueError("incompatible views")
    ma,mb=a[:,:,3]>.5,b[:,:,3]>.5
    union=ma|mb
    shared=ma&mb
    if not union.any(): raise ValueError("empty render")
    return {"silhouette_iou":float(shared.sum()/union.sum()),"overlap_rgb_mae":float(np.abs(a[:,:,:3][shared]-b[:,:,:3][shared]).mean()) if shared.any() else None}
def main():
    p=argparse.ArgumentParser()
    for n in ("baseline","q4","out"): p.add_argument("--"+n,type=Path,required=True)
    p.add_argument("--q8",type=Path)
    a=p.parse_args(sys.argv[sys.argv.index("--")+1:])
    base=load_review(a.baseline,"procedural_fixture_not_sam3d")
    variants={}
    for dtype,d in (("q4_k",a.q4),("q8_0",a.q8)):
        if d is None: continue
        m=load_review(d,"sam3d_raw")
        receipt=m["inference"]
        if receipt["dtype"]!=dtype or receipt["image_sha256"]!=digest(a.baseline/"front.png") or receipt["mask_sha256"]!=digest(a.baseline/"mask.png"):
            raise ValueError("baseline/quantization mismatch")
        variants[dtype]={"topology":m["cleaned_topology"],"glb_bytes":m["files"]["candidate.glb"]["bytes"],"wall_seconds":receipt["wall_seconds"],"peak_rss_kib":receipt["peak_rss_kib"],"views":{n:compare(pixels(a.baseline/n),pixels(d/n)) for n in ("front.png","side.png","back.png","angle.png")}}
    a.out.write_text(json.dumps({"status":"NOT_APPROVED","baseline_topology":base["cleaned_topology"],"alignment":"normalized bounding box; orientation not corrected","texture":"procedural bake; not neural texture","quality_limit":"no aesthetic or shape correctness claim; human review required","variants":variants,"q8_status":"not_tested" if a.q8 is None else "compared"},indent=2))
if __name__=="__main__": main()
