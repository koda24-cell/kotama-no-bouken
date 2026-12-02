"""Layered PNG animation bridge; input artwork is never overwritten."""
import argparse
import hashlib
import json
import math
from pathlib import Path
from PIL import Image, ImageDraw

def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))

def save_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")

def fixture(root):
    root.mkdir(parents=True, exist_ok=False)
    layers = []
    for name, pivot, box, color in [
        ("body", [64, 92], (48, 45, 80, 103), "#537caf"),
        ("hair", [64, 35], (43, 15, 85, 43), "#d8b7ed"),
        ("arm", [79, 52], (77, 49, 112, 62), "#e0ad8f"),
        ("cloth", [64, 78], (47, 77, 82, 113), "#8c66bc"),
    ]:
        im = Image.new("RGBA", (128,128))
        ImageDraw.Draw(im).rounded_rectangle(box, radius=5, fill=color)
        im.save(root/(name+".png"))
        layers.append({"id":name,"file":name+".png","pivot":pivot})
    save_json(root/"rig.json", {"width":128,"height":128,"fps":12,
        "frame_count":24,"loop":False,"ground_y":113,"layers":layers,
        "source":"synthetic fixture; not a character asset"})

def render(root, motion_path, out):
    rig = load_json(root/"rig.json")
    motion = load_json(motion_path)
    w,h,n,fps = (rig[k] for k in ("width","height","frame_count","fps"))
    if not (1<=w<=2048 and 1<=h<=2048 and 2<=n<=48 and 1<=fps<=60 and w*h*n<=30_000_000):
        raise ValueError("Unsupported canvas or frame budget")
    layers = []
    names = set()
    for spec in rig["layers"]:
        name = spec["id"]
        file = Path(spec["file"])
        if name in names or file.name!=str(file) or file.suffix.lower()!=".png":
            raise ValueError("Invalid layer identity or file")
        p = root/file
        if p.is_symlink():
            raise ValueError("Symlink layer")
        with Image.open(p) as src:
            if src.size!=(w,h) or src.format!="PNG":
                raise ValueError("Layer dimensions/format differ")
            layer = src.convert("RGBA")
        pivot = tuple(spec["pivot"])
        if len(pivot)!=2 or not (0<=pivot[0]<w and 0<=pivot[1]<h):
            raise ValueError("Invalid pivot")
        layers.append((name,layer,pivot,hashlib.sha256(p.read_bytes()).hexdigest()))
        names.add(name)
    if not 1<=len(layers)<=20 or len(motion["frames"])!=n:
        raise ValueError("Invalid layers or frame count")
    out.mkdir(parents=True, exist_ok=False)
    frames = out/"frames"
    frames.mkdir()
    images=[]
    for i,frame in enumerate(motion["frames"]):
        if set(frame)!=names:
            raise ValueError("Motion does not match rig")
        canvas=Image.new("RGBA",(w,h))
        for name,layer,pivot,_ in layers:
            v=frame[name]
            if set(v)!={"x","y","angle"} or any(type(v[k]) not in (int,float) or not math.isfinite(v[k]) or abs(v[k])>limit for k,limit in (("x",w/4),("y",h/4),("angle",45))):
                raise ValueError("Invalid transform")
            angle=v["angle"]
            moved=layer.rotate(angle,resample=Image.Resampling.BICUBIC,center=pivot,translate=(v["x"],v["y"]))
            canvas.alpha_composite(moved)
        canvas.save(frames/f"frame-{i:03d}.png")
        images.append(canvas)
    cols=min(6,n)
    rows=math.ceil(n/cols)
    sheet=Image.new("RGBA",(w*cols,h*rows))
    for i,im in enumerate(images):
        sheet.paste(im,((i%cols)*w,(i//cols)*h))
    sheet.save(out/"sheet.png")
    durations=[round((i+1)*1000/fps)-round(i*1000/fps) for i in range(n)]
    images[0].save(out/"preview.png",save_all=True,append_images=images[1:],duration=durations,
        loop=0 if rig["loop"] else 1,disposal=1,blend=0)
    save_json(out/"sheet.json", {"frames":n,"frame_count":n,"frame_width":w,"frame_height":h,
        "width":w,"height":h,"sheet_columns":cols,"sheet_rows":rows,"fps":fps,
        "loop":rig["loop"],"direction":"forward","ground_y":rig["ground_y"],
        "source":rig["source"],"review_status":"NOT_APPROVED",
        "filenames":[p.name for p in sorted(frames.glob("*.png"))],
        "layer_sha256":{name:digest for name,_,_,digest in layers},
        "motion_sha256":hashlib.sha256(motion_path.read_bytes()).hexdigest()})
    print("Layer rendering complete:",n,"frames,",len(layers),"independent layers")

def main():
    p=argparse.ArgumentParser()
    sub=p.add_subparsers(dest="command",required=True)
    f=sub.add_parser("fixture");f.add_argument("root",type=Path)
    r=sub.add_parser("render");r.add_argument("root",type=Path);r.add_argument("motion",type=Path);r.add_argument("out",type=Path)
    a=p.parse_args()
    if a.command=="fixture": fixture(a.root)
    else: render(a.root,a.motion,a.out)

if __name__=="__main__":
    main()
