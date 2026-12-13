"""Prepare an existing progress-site register.py compatible manifest, no automatic publishing."""
import argparse, hashlib, json, re
from datetime import datetime, timezone
from pathlib import Path
def main():
    p=argparse.ArgumentParser()
    for k in ("source-sha","id","name","floor","version"): p.add_argument("--"+k,required=True)
    p.add_argument("--run-id",type=int,required=True)
    p.add_argument("--source",type=Path,required=True)
    p.add_argument("--out",type=Path,required=True)
    p.add_argument("--publication-cleared",action="store_true",required=True)
    p.add_argument("--scan-cleared",action="store_true",required=True)
    a=p.parse_args()
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,79}",a.id) or not re.fullmatch(r"[0-9a-f]{40}",a.source_sha) or a.run_id<=0:
        p.error("invalid evidence identifiers")
    m=json.loads((a.source/"review.json").read_text())
    if m.get("mode")!="sam3d_raw" or m.get("approval")!="NOT_APPROVED" or m.get("inference",{}).get("status")!="raw_mesh_generated":
        raise ValueError("fixture or incomplete inference cannot be published as SAM3D")
    images=[]
    for view in ("front","side","back","angle"):
        file=view+".png"
        data=(a.source/file).read_bytes()
        digest=hashlib.sha256(data).hexdigest()
        if data[:8]!=bytes.fromhex("89504e470d0a1a0a") or digest!=m["files"][file]["sha256"]: raise ValueError("image verification failed")
        images.append({"view":view,"file":file,"sha256":digest})
    a.out.write_text(json.dumps({"id":a.id,"name":a.name,"floor":a.floor,"version":a.version,"run_id":a.run_id,"source_sha":a.source_sha,"updated_at":datetime.now(timezone.utc).isoformat(),"publication_cleared":True,"status":"承認待ち","approval_state":"NOT_APPROVED","kind":"render","images":images},ensure_ascii=False,indent=2))
if __name__=="__main__": main()
