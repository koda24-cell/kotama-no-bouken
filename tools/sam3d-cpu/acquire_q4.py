"""Pinned public Q4 model acquisition and whole-file scan; no inference."""
import argparse
import hashlib
import json
import pathlib
import re
import shutil
import subprocess
import time
import urllib.request
from urllib.parse import urlsplit

LIMIT = 2047 * 1024 * 1024
REPO = "Asher-1/SAM_3D_OBJECTS_GGUF"
REVISION = "4bbba74c0d69705e612c5dabb73fa93281a09a70"
NAMES = {"moge_vitl-f16.gguf"} | {n+"-q4_k.gguf" for n in ("ss_generator","ss_decoder","slat_generator","slat_decoder_gs","slat_decoder_gs_4","slat_decoder_mesh")}

def load_manifest(path):
    m=json.loads(path.read_text())
    if m["repo"]!=REPO or m["revision"]!=REVISION or set(m["files"])!=NAMES:
        raise ValueError("unexpected model inventory")
    if not all(re.fullmatch(r"[0-9a-f]{64}",h) for h in m["files"].values()):
        raise ValueError("invalid source hashes")
    return m

def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()

def download(url, target, expected):
    h=hashlib.sha256()
    count=0
    start=time.monotonic()
    with urllib.request.urlopen(url,timeout=90) as response:
        final=urlsplit(response.geturl())
        if final.scheme!="https":
            raise ValueError("non-HTTPS redirect")
        size=response.headers.get("Content-Length")
        if size and not 0<int(size)<=LIMIT:
            raise ValueError("file exceeds whole-file scan limit")
        with target.open("xb") as f:
            while block:=response.read(1024*1024):
                count+=len(block)
                if count>LIMIT or time.monotonic()-start>900:
                    raise ValueError("download size/time limit")
                h.update(block)
                f.write(block)
    if h.hexdigest()!=expected or (size and count!=int(size)):
        raise ValueError("download hash/size mismatch")
    return count,final.hostname

def scan(path, log):
    if not 0<path.stat().st_size<=LIMIT:
        raise ValueError("BLOCKED_UNSCANNED: whole-file scan limit")
    cmd=["clamscan","--stdout","--max-filesize=2047M","--max-scansize=4096M","--max-scantime=0","--alert-exceeds-max=yes",str(path)]
    with log.open("w") as f:
        rc=subprocess.run(cmd,stdout=f,stderr=subprocess.STDOUT,timeout=600).returncode
    s=log.read_text(errors="replace")
    if rc!=0 or not re.search(r"(?m)^Scanned files:\s+1\s*$",s) or not re.search(r"(?m)^Infected files:\s+0\s*$",s) or re.search(r"(?im)ERROR:|Total errors:\s+[1-9]|Limits.Exceeded|skipp",s):
        raise ValueError("BLOCKED_UNSCANNED: scan did not pass")
    return {"exit":rc,"scanned_files":1,"infected_files":0,"command":cmd}

def main():
    p=argparse.ArgumentParser()
    for n in ("manifest","quarantine","models","report"):p.add_argument("--"+n,type=pathlib.Path,required=True)
    p.add_argument("--image-id",required=True)
    a=p.parse_args()
    if not re.fullmatch(r"sha256:[0-9a-f]{64}",a.image_id):
        p.error("require built local immutable image ID")
    m=load_manifest(a.manifest)
    a.report.mkdir(parents=True,exist_ok=True)
    a.quarantine.mkdir(parents=True,exist_ok=False)
    a.models.mkdir(parents=True,exist_ok=False)
    if shutil.disk_usage(a.quarantine).free<5*1024**3:
        raise ValueError("insufficient runner disk")
    report={"source":m["repo"],"revision":m["revision"],"license":m["license"],"image_id":a.image_id,"q8":m["blocked_q8"],"q8_status":"BLOCKED_UNSCANNED","stage":"Q4 model acquisition and individual load only","files":{},"inference":False,"approval":"NOT_APPROVED"}
    def save(): (a.report/"weights-report.json").write_text(json.dumps(report,indent=2))
    report["scanner"]=subprocess.check_output(["clamscan","--version"],text=True).strip()
    save()
    try:
        for name,expected in sorted(m["files"].items()):
            url=f"https://huggingface.co/{REPO}/resolve/{REVISION}/{name}"
            row={"url":url,"expected_sha256":expected,"status":"NOT_DOWNLOADED"}
            report["files"][name]=row
            q=a.quarantine/name
            try:
                size,host=download(url,q,expected)
                row.update(bytes=size,sha256=expected,redirect_host=host,status="BLOCKED_UNSCANNED")
                row["scan"]=scan(q,a.report/(name+".scan.log"))
                if digest(q)!=expected:
                    raise ValueError("hash changed after scan")
                with q.open("rb") as f:
                    if f.read(4)!=b"GGUF":raise ValueError("invalid GGUF magic")
                target=a.models/name
                q.rename(target)
                row["status"]="SAFETY_CHECK_OK"
                t=time.monotonic()
                cmd=["docker","run","--rm","--pull=never","--network=none","--cap-drop=ALL","--security-opt=no-new-privileges","--memory=12g","--memory-swap=12g","--cpus=2","--pids-limit=256","--user","65534:65534","-v",str(a.models.resolve())+":/models:ro",a.image_id,"info","--model","/models/"+name]
                with (a.report/(name+".load.log")).open("w") as f:
                    rc=subprocess.run(cmd,stdout=f,stderr=subprocess.STDOUT,timeout=180).returncode
                log=(a.report/(name+".load.log")).read_text(errors="replace")
                rss=re.search(r"Maximum resident set size \(kbytes\):\s*(\d+)",log)
                row.update(load_exit=rc,load_seconds=round(time.monotonic()-t,3),load_peak_rss_kib=int(rss.group(1)) if rss else None)
                if rc or not re.search(r"(?m)^tensors:\s+[1-9]\d*\s*$",log):
                    raise ValueError("CPU model load failed")
                row["status"]="CPU_LOAD_OK"
            except Exception as exc:
                row["error_type"]=type(exc).__name__
                # Never log signed redirect query or response body.
                if isinstance(exc,ValueError): row["reason"]=str(exc)
                raise
            finally:
                save()
        report["q4_status"]="ALL_INDIVIDUAL_CPU_LOADS_OK"
    except Exception:
        report["q4_status"]="FAILED_OR_BLOCKED"
        raise
    finally:
        save()
if __name__=="__main__":main()
