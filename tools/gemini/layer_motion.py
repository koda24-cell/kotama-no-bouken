"""Generate bounded motion keyframes, never executable code, from a layer rig."""
import argparse
import json
import math
import os
import urllib.request
import urllib.error
from pathlib import Path

MODEL = "gemini-3.1-flash-lite"

def main():
    p=argparse.ArgumentParser()
    p.add_argument("rig",type=Path)
    p.add_argument("output",type=Path)
    a=p.parse_args()
    rig=json.loads(a.rig.read_text(encoding="utf-8"))
    names=[l["id"] for l in rig["layers"]]
    n=rig["frame_count"]
    indices=[0, n//4, n//2, 3*n//4, n-1]
    fields={"type":"OBJECT","properties":{k:{"type":"NUMBER"} for k in ("x","y","angle")},"required":["x","y","angle"]}
    pose={"type":"OBJECT","properties":{name:fields for name in names},"required":names}
    schema={"type":"OBJECT","properties":{"poses":{"type":"ARRAY","minItems":5,"maxItems":5,"items":pose}},"required":["poses"]}
    context={"canvas":[rig["width"],rig["height"]],"fps":rig["fps"],"frames":indices,
             "layers":[{"id":l["id"],"pivot":l["pivot"]} for l in rig["layers"]]}
    prompt="Create 5 key poses for a subtle magic cast. Move hair, arm and cloth independently; body stays stable. Anticipate, gather, release, recover. Return JSON only. x/y in pixels within 15% canvas, angle within 30 degrees. First and last poses all zero. At least two distinct non-body parts must move. Context: "+json.dumps(context)
    payload={"contents":[{"parts":[{"text":prompt}]}],"generationConfig":{
        "responseMimeType":"application/json","responseSchema":schema,"maxOutputTokens":2400,"temperature":0.4}}
    request=urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/"+MODEL+":generateContent",
        data=json.dumps(payload).encode(),headers={"Content-Type":"application/json","x-goog-api-key":os.environ["GEMINI_API_KEY"]})
    try:
        with urllib.request.urlopen(request,timeout=90) as response:
            result=json.loads(response.read(200000))
    except urllib.error.HTTPError as exc:
        raise SystemExit(f"Gemini HTTP {exc.code}") from None
    answer=json.loads("".join(x.get("text","") for x in result["candidates"][0]["content"]["parts"] if not x.get("thought")))
    poses=answer["poses"]
    if len(poses)!=5: raise ValueError("Expected five poses")
    for pose in poses:
        if set(pose)!=set(names): raise ValueError("Unexpected layers")
        for v in pose.values():
            if set(v)!={"x","y","angle"}: raise ValueError("Unexpected transform")
            for k,limit in (("x",rig["width"]*.15),("y",rig["height"]*.15),("angle",30)):
                if type(v[k]) not in (int,float) or not math.isfinite(v[k]) or abs(v[k])>limit:
                    raise ValueError("Out-of-range transform")
    zero={name:{"x":0,"y":0,"angle":0} for name in names}
    poses[0]=zero
    poses[-1]=zero
    if sum(any(any(p[name][k] != 0 for k in ("x","y","angle")) for p in poses) for name in names if name!="body")<2:
        raise ValueError("Independent motion not demonstrated")
    frames=[]
    for i in range(n):
        j=next(j for j in range(4) if indices[j]<=i<=indices[j+1])
        t=(i-indices[j])/(indices[j+1]-indices[j])
        t=t*t*(3-2*t)
        frames.append({name:{k:round((1-t)*poses[j][name][k]+t*poses[j+1][name][k],4) for k in ("x","y","angle")} for name in names})
    a.output.write_text(json.dumps({"model":MODEL,"frames":frames,"keyframe_indices":indices,"keyframes":poses,
        "review_status":"NOT_APPROVED"},indent=2)+"\n",encoding="utf-8")
    print("Gemini independent layer keyframes saved")

if __name__=="__main__":
    main()
