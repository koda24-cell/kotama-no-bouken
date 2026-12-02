"""Actual RGB-only part mask and relative-depth inference on CPU.
No ground truth masks/depth or source geometry is read."""
import os,json,hashlib,itertools
from pathlib import Path
from collections import deque
import numpy as np,torch
from PIL import Image,ImageFilter
from transformers import AutoImageProcessor,AutoModelForDepthEstimation,SamModel,SamProcessor
ROOT=Path(os.environ["DEPTH_INPUT"]);OUT=Path(os.environ["DEPTH_OUTPUT"]);OUT.mkdir(parents=True,exist_ok=True)
MODEL=Path(os.environ["DEPTH_MODEL"]);N=384
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(MODEL/"model.safetensors")=="3152477ce0d8d6978d76b995120de97cb5b928701fd0f817769f59e249a16b70"
assert sha(MODEL/"sam"/"model.safetensors")=="892c410e496344e527255ccdcb2cb7244a609acb5389c7c4fdba1288f861c579"
manifest=json.loads((ROOT/"reference_manifest.json").read_text())
assert manifest["span_m"]==3.4 and manifest["views"]==["front","angle","side","back","opposite"]
expected={v:manifest["files"]["source_"+v+".png"] for v in manifest["views"]}
torch.set_num_threads(2)
def components(mask):
    todo=mask.copy();result=[]
    for y,x in np.argwhere(mask):
        if not todo[y,x]:continue
        q=deque([(int(y),int(x))]);todo[y,x]=False;pts=[]
        while q:
            j,i=q.popleft();pts.append((j,i))
            for v,u in ((j-1,i),(j+1,i),(j,i-1),(j,i+1)):
                if 0<=v<N and 0<=u<N and todo[v,u]:todo[v,u]=False;q.append((v,u))
        if len(pts)>120:
            a=np.zeros_like(mask);p=np.array(pts);a[p[:,0],p[:,1]]=True;result.append(a)
    return sorted(result,key=lambda a:int(a.sum()),reverse=True)
def gray(a):return Image.fromarray(np.uint8(a)*255)
def bbox(a):
    yy,xx=np.where(a);return [max(0,int(xx.min()*1000/N)-6),max(0,int(yy.min()*1000/N)-6),min(999,int((xx.max()+1)*1000/N)+6),min(999,int((yy.max()+1)*1000/N)+6)]
sam=SamModel.from_pretrained(str(MODEL/"sam"),local_files_only=True,use_safetensors=True,trust_remote_code=False).eval()
sp=SamProcessor.from_pretrained(str(MODEL/"sam"),local_files_only=True,trust_remote_code=False)
views={};images={}
for name,hashvalue in expected.items():
    f=ROOT/("source_"+name+".png");assert sha(f)==hashvalue
    im=Image.open(f).convert("RGB");assert im.size==(1000,1000);images[name]=im
    rgb=np.asarray(im.resize((N,N),Image.Resampling.LANCZOS),np.float32)
    bg=np.median(np.concatenate([rgb[:16].reshape(-1,3),rgb[-16:].reshape(-1,3),rgb[:,:16].reshape(-1,3),rgb[:,-16:].reshape(-1,3)]),axis=0)
    fg=np.linalg.norm(rgb-bg,axis=2)>14
    fg=np.asarray(gray(fg).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)))>127
    comps=components(fg);assert len(comps)>=3,(name,[int(a.sum()) for a in comps])
    comps=comps[:3]
    boxes=[bbox(a) for a in comps]
    ins=sp(images=im,input_boxes=[boxes],return_tensors="pt")
    with torch.inference_mode():out=sam(**ins,multimask_output=True)
    masks=sp.image_processor.post_process_masks(out.pred_masks.cpu(),ins["original_sizes"],ins["reshaped_input_sizes"])[0].numpy()
    scores=out.iou_scores[0].detach().cpu().numpy()
    parts=[]
    for i,a in enumerate(comps):
        candidates=[]
        for j,m in enumerate(masks[i]):
            sm=np.asarray(gray(m).resize((N,N),Image.Resampling.NEAREST))>127
            overlap=float((sm&a).sum()/max(1,(sm|a).sum()))
            candidates.append((overlap+.1*float(scores[i,j]),sm,overlap,float(scores[i,j])))
        _,mask,overlap,score=max(candidates,key=lambda q:q[0])
        # SAM mask is not replaced by the color seed; reject unusable masks.
        assert overlap>.45 and 120<mask.sum()<N*N/3,(name,i,overlap)
        allowed=np.asarray(gray(a).filter(ImageFilter.MaxFilter(9)))>127
        mask=mask&allowed
        largest=components(mask);assert largest
        mask=largest[0]
        color=np.median(rgb[mask],axis=0);color=color/max(1,color.sum())
        parts.append({"mask":mask,"color":color,"seed_overlap":overlap,"sam_score":score,"box":boxes[i]})
    views[name]=parts
    print("RGB_PARTS",name,[(p["seed_overlap"],p["sam_score"],int(p["mask"].sum())) for p in parts],flush=True)
del sam,sp,out,ins,masks
# Match by shaded material chromaticity, not source IDs or reference masks.
front=views["front"]
front.sort(key=lambda p:float(np.where(p["mask"])[1].mean()))
for v in views:
    if v=="front":continue
    parts=views[v]
    perm=min(itertools.permutations(range(3)),key=lambda q:sum(float(np.linalg.norm(front[i]["color"]-parts[q[i]]["color"])) for i in range(3)))
    views[v]=[parts[i] for i in perm]
processor=AutoImageProcessor.from_pretrained(str(MODEL),local_files_only=True,trust_remote_code=False,use_fast=False)
model=AutoModelForDepthEstimation.from_pretrained(str(MODEL),local_files_only=True,trust_remote_code=False,use_safetensors=True).cpu().eval()
report={"status":"NOT_APPROVED","scope":"five ordinary shaded exploded RGB renders; automatically proposed boxes + SAM, matching by material chromaticity; not general semantic recognition","input_sha256":expected,"models":{"depth":"Depth Anything V2 Small / Apache-2.0","segmentation":"facebook/sam-vit-base / Apache-2.0"},"metric_depth":False,"parts":{}}
for name,im in images.items():
    with torch.inference_mode():
        d=model(**processor(images=im,return_tensors="pt")).predicted_depth
        depth=torch.nn.functional.interpolate(d.unsqueeze(1),size=(N,N),mode="bicubic",align_corners=False)[0,0].numpy()
    assert np.isfinite(depth).all() and np.ptp(depth)>0
    im.save(OUT/("source_"+name+".png"))
    np.save(OUT/(name+"_relative.npy"),depth,allow_pickle=False)
    Image.fromarray(np.uint8(np.clip((depth-depth.min())/np.ptp(depth),0,1)*255)).save(OUT/(name+"_depth.png"))
    combined=np.zeros((N,N,3),np.uint8)
    for i,p in enumerate(views[name]):
        key=f"part_{i+1}"
        mask=p["mask"];gray(mask).save(OUT/(key+"_"+name+"_mask.png"))
        combined[mask]=[(238,90,60),(70,220,100),(70,115,245)][i]
        report["parts"].setdefault(key,{})[name]={"mask_pixels":int(mask.sum()),"sam_predicted_iou":p["sam_score"],"seed_overlap":p["seed_overlap"],"box":p["box"],"chromaticity":p["color"].tolist()}
    Image.fromarray(combined).save(OUT/(name+"_parts.png"))
report["files"]={p.name:sha(p) for p in OUT.iterdir() if p.is_file()}
(OUT/"inference_report.json").write_text(json.dumps(report,indent=2))
print("RGB_AI_INFERENCE",json.dumps(report),flush=True)
