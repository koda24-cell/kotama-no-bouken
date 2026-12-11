"""Bounded CPU benchmark; model files supplied only after source/license/hash review."""
import argparse, hashlib, json, pathlib, subprocess, time

def sha(p):
    h = hashlib.sha256()
    with p.open("rb") as f:
        for block in iter(lambda: f.read(1024*1024), b""):
            h.update(block)
    return h.hexdigest()

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--image", type=pathlib.Path, required=True)
    p.add_argument("--mask", type=pathlib.Path, required=True)
    p.add_argument("--models", type=pathlib.Path, required=True)
    p.add_argument("--hashes", type=pathlib.Path, required=True)
    p.add_argument("--out", type=pathlib.Path, required=True)
    p.add_argument("--container", required=True, help="Local reviewed Docker image ID sha256:...")
    p.add_argument("--license-reviewed", action="store_true", required=True)
    p.add_argument("--seconds", type=int, default=2400)
    p.add_argument("--variant", choices=("q4_k","q8_0","both"), default="both")
    p.add_argument("--acquisition-receipt", type=pathlib.Path, required=True)
    p.add_argument("--steps", type=int, default=8)
    a = p.parse_args()
    import re
    if not re.fullmatch(r"sha256:[0-9a-f]{64}", a.container) or not 60 <= a.seconds <= 7200 or not 1 <= a.steps <= 50:
        p.error("require immutable local image ID and bounded timeout")
    subprocess.run(["docker","image","inspect",a.container],check=True,stdout=subprocess.DEVNULL)
    models = a.models.resolve()
    expected = json.loads(a.hashes.read_text())
    expected = expected.get("files", expected)
    variants = ("q4_k","q8_0") if a.variant=="both" else (a.variant,)
    receipt = json.loads(a.acquisition_receipt.read_text())
    if variants != ("q4_k",) or receipt.get("q4_status") != "ALL_INDIVIDUAL_CPU_LOADS_OK" or receipt.get("image_id") != a.container:
        raise ValueError("only individually scanned and loaded Q4 is eligible; Q8 remains blocked")
    families = ["ss_generator","ss_decoder","slat_generator","slat_decoder_gs","slat_decoder_gs_4","slat_decoder_mesh"]
    required = {"moge_vitl-f16.gguf"} | {f"{family}-{dtype}.gguf" for family in families for dtype in variants}
    if not required.issubset(expected):
        raise ValueError("missing reviewed model hash entries")
    for name in sorted(required):
        f = models/name
        row = receipt.get("files",{}).get(name,{})
        if row.get("status") != "CPU_LOAD_OK" or row.get("sha256") != expected[name] or row.get("scan",{}).get("exit") != 0:
            raise ValueError("missing validated weight scan/load receipt: "+name)
        if f.is_symlink() or sha(f) != expected[name]:
            raise ValueError("model hash mismatch: "+name)
        with f.open("rb") as stream:
            if stream.read(4) != b"GGUF":
                raise ValueError("invalid GGUF: "+name)
    a.out.mkdir(parents=True,exist_ok=False)
    inputs = {"image_sha256":sha(a.image),"mask_sha256":sha(a.mask),"model_hashes":{n:expected[n] for n in sorted(required)},"seed":42,"threads":2,"memory_limit":"12g","container":a.container,"ss_steps":a.steps,"slat_steps":a.steps,"weights_receipt_sha256":sha(a.acquisition_receipt),"experiment":"synthetic_rock_smoke_test"}
    for dtype in variants:
        d = (a.out/dtype).resolve()
        d.mkdir()
        name = "sam3d-cpu-"+dtype+"-"+str(time.time_ns())
        cmd = ["docker","run","--rm","--pull=never","--name",name,"--network=none","--cap-drop=ALL","--security-opt=no-new-privileges","--memory=12g","--memory-swap=12g","--cpus=2","--pids-limit=256","--user",str(__import__("os").getuid())+":"+str(__import__("os").getgid()),"-v",str(models)+":/models:ro","-v",str(a.image.resolve())+":/input.png:ro","-v",str(a.mask.resolve())+":/mask.png:ro","-v",str(d)+":/out:rw",a.container,"image-to-3d","--model","/models","--moge-model","/models/moge_vitl-f16.gguf","--image","/input.png","--mask","/mask.png","--dtype",dtype,"--backend","cpu","--seed","42","--threads","2","--ss-attention","strict","--ss-steps",str(a.steps),"--slat-steps",str(a.steps),"--out","/out/output.ply","--mesh-vertices-out","/out/vertices.samt","--mesh-faces-out","/out/faces.samt","--dtype-contract-out","/out/dtype.json"]
        t = time.monotonic()
        rc = None
        status = "failed"
        with (d/"run.log").open("w") as log:
            try:
                rc = subprocess.run(cmd,stdout=log,stderr=subprocess.STDOUT,timeout=a.seconds).returncode
                status = "raw_mesh_generated" if rc == 0 and all((d/n).is_file() and (d/n).stat().st_size > 20 for n in ("vertices.samt","faces.samt","output.ply","dtype.json")) else "failed"
            except subprocess.TimeoutExpired:
                status = "timeout"
            finally:
                subprocess.run(["docker","rm","-f",name],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        m = re.search(r"Maximum resident set size \(kbytes\):\s*(\d+)",(d/"run.log").read_text(errors="replace"))
        (d/"metrics.json").write_text(json.dumps({**inputs,"dtype":dtype,"status":status,"exit_code":rc,"wall_seconds":round(time.monotonic()-t,3),"peak_rss_kib":int(m.group(1)) if m else None,"approval":"NOT_APPROVED","raw_hashes":{n:sha(d/n) for n in ("vertices.samt","faces.samt","output.ply","dtype.json") if (d/n).is_file()}},indent=2))
    return 0 if all(json.loads((a.out/d/"metrics.json").read_text())["status"]=="raw_mesh_generated" for d in variants) else 1
if __name__ == "__main__":
    raise SystemExit(main())
