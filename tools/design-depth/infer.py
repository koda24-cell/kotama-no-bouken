"""CPU-only relative depth inference from a verified original render, no paid service."""
import os,json,hashlib,time
from pathlib import Path
import numpy as np,torch
from PIL import Image
from transformers import AutoImageProcessor,AutoModelForDepthEstimation
ROOT=Path(os.environ["DEPTH_INPUT"]);OUT=Path(os.environ["DEPTH_OUTPUT"]);OUT.mkdir(parents=True,exist_ok=True)
MODEL=Path(os.environ["DEPTH_MODEL"])
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(MODEL/"model.safetensors")=="3152477ce0d8d6978d76b995120de97cb5b928701fd0f817769f59e249a16b70"
expected={"crest_front.png":"0e36c817f74f0a8b2cb885e93cbd7edbb2c5e00b744645388757fcd775c2a39b","target_mask.png":"658db841f8e5594a86a47b9873a7e3c332ef1ac3f91eb903d38f70cb3b6e0317","actual_depth.png":"de86dfcaf70507a7d55be9e6785b90975cce86a358010a245d42f4f9355e68da"}
for k,v in expected.items():assert sha(ROOT/k)==v,k
im=Image.open(ROOT/"crest_front.png").convert("RGB")
assert im.size==(1000,1000)
torch.set_num_threads(2)
start=time.monotonic()
processor=AutoImageProcessor.from_pretrained(str(MODEL),local_files_only=True,trust_remote_code=False,use_fast=False)
model=AutoModelForDepthEstimation.from_pretrained(str(MODEL),local_files_only=True,trust_remote_code=False,use_safetensors=True).cpu().eval()
with torch.inference_mode():
    out=model(**processor(images=im,return_tensors="pt")).predicted_depth
    depth=torch.nn.functional.interpolate(out.unsqueeze(1),size=(1000,1000),mode="bicubic",align_corners=False)[0,0].numpy()
assert np.isfinite(depth).all() and np.ptp(depth)>0
# Orthographic render 1.35m frame, known 1.2m raster field.
def to_grid(a,mode):
    return np.asarray(Image.fromarray(a).crop((55,55,945,945)).resize((192,192),mode))
pred=to_grid(depth.astype(np.float32),Image.Resampling.BILINEAR)
mask=np.asarray(Image.open(ROOT/"target_mask.png").convert("L"))>127
truth=np.asarray(Image.open(ROOT/"actual_depth.png").convert("L"),dtype=np.float32)/255
# Independent simple color segmentation for this controlled uniform backdrop only.
rgb=np.asarray(im,dtype=np.float32);bg=np.median(np.concatenate([rgb[:25,:25].reshape(-1,3),rgb[-25:,:25].reshape(-1,3),rgb[:25,-25:].reshape(-1,3)]),axis=0)
dist=np.linalg.norm(rgb-bg,axis=2)
seg=to_grid((dist>18).astype(np.uint8)*255,Image.Resampling.NEAREST)>127
iou=float((seg&mask).sum()/(seg|mask).sum())
a=pred[mask];lo,hi=np.percentile(a,[2,98]);assert hi>lo
normalized=np.where(mask,np.clip((pred-lo)/(hi-lo),0,1),0)
# Relative-depth model is not a metric scanner. Fit scale/offset only for diagnosis;
# reconstructed input is percentile-normalized, not fitted to the answer.
fit=np.linalg.lstsq(np.column_stack((a,np.ones_like(a))),truth[mask],rcond=None)[0]
err=float(np.mean(abs(a*fit[0]+fit[1]-truth[mask])))
corr=float(np.corrcoef(a,truth[mask])[0,1])
Image.fromarray(np.uint8(mask*255)).save(OUT/"target_mask.png")
Image.fromarray(np.uint8(np.rint(normalized*255))).save(OUT/"target_depth.png")
Image.fromarray(np.uint8(seg*255)).save(OUT/"extracted_mask.png")
Image.fromarray(np.uint8(np.clip((depth-depth.min())/np.ptp(depth),0,1)*255)).save(OUT/"full_relative_depth.png")
im.save(OUT/"source_render.png")
np.save(OUT/"relative_depth.npy",depth,allow_pickle=False)
report={"model":"depth-anything/Depth-Anything-V2-Small-hf","revision":"32d03942121d29edb49de4e2cc15831558af3f36","license":"Apache-2.0","model_sha256":sha(MODEL/"model.safetensors"),"device":"cpu","seconds":round(time.monotonic()-start,2),"source_run":46785906087,"source_sha256":expected,"input_mask":"known fixture; independently estimated background mask reported separately","background_mask_iou":iou,"relative_depth_correlation":corr,"affine_aligned_normalized_mae":err,"metric_depth":False,"depth_range_m":.18,"files":{p.name:sha(p) for p in OUT.iterdir() if p.is_file()}}
(OUT/"inference_report.json").write_text(json.dumps(report,indent=2))
print("NEURAL_DEPTH_VERIFIED",json.dumps(report),flush=True)
