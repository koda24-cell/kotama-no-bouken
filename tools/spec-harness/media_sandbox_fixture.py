"""Synthetic media I/O acceptance fixture, not a production generator."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import socket
import struct
import wave
import zlib

PROFILES = {"image": ("source.ppm", "candidate.png"), "audio": ("source.wav", "candidate.wav")}
SIZE = 16
RATE = 8000
FRAMES = 800

def require(condition, message):
    if not condition:
        raise ValueError(message)

def wav(samples):
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as stream:
        stream.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        stream.writeframes(struct.pack("<" + "h" * len(samples), *samples))
    return buffer.getvalue()

def source_bytes(profile):
    if profile == "image":
        return b"P6\n16 16\n255\n" + bytes(v for y in range(SIZE) for x in range(SIZE) for v in (x*16, y*16, 80))
    if profile == "audio":
        return wav([((i % 40) - 20) * 200 for i in range(FRAMES)])
    raise ValueError("unknown profile")

def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind+data))

def convert(profile, raw):
    require(raw == source_bytes(profile), "fixture source mismatch")
    if profile == "image":
        pixels = raw[len(b"P6\n16 16\n255\n"):]
        rows = b"".join(b"\x00"+pixels[i:i+SIZE*3] for i in range(0,len(pixels),SIZE*3))
        header = struct.pack(">IIBBBBB",SIZE,SIZE,8,2,0,0,0)
        return b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",header)+chunk(b"IDAT",zlib.compress(rows))+chunk(b"IEND",b"")
    with wave.open(io.BytesIO(raw), "rb") as stream:
        require(stream.getparams()[:4] == (1, 2, RATE, FRAMES), "unexpected WAV format")
        samples = struct.unpack("<"+"h"*FRAMES, stream.readframes(FRAMES))
    return wav([s//2 for s in samples])

def read_exact(directory, filename):
    root = Path(directory)
    require(root.is_dir() and not root.is_symlink(), "invalid fixture directory")
    require({p.name for p in root.iterdir()} == {filename}, "unexpected file set")
    p = root/filename
    require(p.is_file() and not p.is_symlink() and p.stat().st_nlink==1, "unsafe input/output")
    require(0 < p.stat().st_size <= 65536, "unexpected file size")
    return p.read_bytes()

def prepare(profile, input_dir):
    root = Path(input_dir)
    root.mkdir(mode=0o755)
    with (root/PROFILES[profile][0]).open("xb") as stream:
        stream.write(source_bytes(profile))

def check_boundary():
    require(os.getuid()!=0 and os.getgid()!=0, "root identity")
    status = dict(line.split(":",1) for line in Path("/proc/self/status").read_text().splitlines() if ":" in line)
    require(int(status["CapEff"].strip(),16)==0 and status["NoNewPrivs"].strip()=="1", "privilege boundary")
    require({name for _,name in socket.if_nameindex()}=={"lo"}, "network boundary")
    require(not Path("/var/run/docker.sock").exists(), "socket exposed")
    require(not any(k in os.environ for k in ("GH_TOKEN","GITHUB_TOKEN","OPENAI_API_KEY","SSH_AUTH_SOCK")), "secret env")
    for target in (Path("/input/probe"),Path("/code/probe"),Path("/sandbox-probe")):
        try:
            target.write_text("probe")
        except OSError:
            pass
        else:
            raise ValueError("unexpected write access")
    Path("/tmp/probe").write_text("ok")

def process(profile, input_dir, output_dir):
    src,dst=PROFILES[profile]
    data=read_exact(input_dir,src)
    root=Path(output_dir)
    require(root.is_dir() and not root.is_symlink() and not any(root.iterdir()),"output not empty")
    with (root/dst).open("xb") as stream:
        stream.write(convert(profile,data))

def verify(profile,input_dir,output_dir):
    src,dst=PROFILES[profile]
    original=read_exact(input_dir,src)
    candidate=read_exact(output_dir,dst)
    require(candidate==convert(profile,original),"candidate mismatch")
    return {"status":"NOT_APPROVED","profile":profile,"source_sha256":hashlib.sha256(original).hexdigest(),"candidate_sha256":hashlib.sha256(candidate).hexdigest(),"bytes":len(candidate)}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("action",choices=("prepare","process","verify"))
    p.add_argument("profile",choices=PROFILES)
    p.add_argument("input_dir")
    p.add_argument("output_dir",nargs="?")
    a=p.parse_args()
    if a.action=="prepare":
        prepare(a.profile,a.input_dir)
    elif a.action=="process":
        check_boundary()
        process(a.profile,a.input_dir,a.output_dir)
    else:
        print(json.dumps(verify(a.profile,a.input_dir,a.output_dir)))

if __name__=="__main__":
    main()
