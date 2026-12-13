"""Minimal strict SAMT raw mesh reader; no pickle or external dependencies."""
import math, struct
from pathlib import Path

def read_triples(path, integer=False):
    p=Path(path)
    with p.open("rb") as f:
        if f.read(4)!=b"SAMT" or f.read(4)!=struct.pack("<i",2):
            raise ValueError("bad SAMT header")
        width,n,kind=struct.unpack("<qqi",f.read(20))
        if width!=3 or not 0<n<=2_000_000 or kind not in ((26,30) if integer else (0,)):
            raise ValueError("bad SAMT shape/type")
        if p.stat().st_size != 28+n*12:
            raise ValueError("bad SAMT payload size")
        triples=list(struct.iter_unpack("<iii" if integer else "<fff",f.read(n*12)))
    if not integer and any(not math.isfinite(v) for t in triples for v in t):
        raise ValueError("nonfinite vertex")
    return triples

def read_mesh(vertices,faces):
    v=read_triples(vertices)
    f=read_triples(faces,True)
    if any(i<0 or i>=len(v) for t in f for i in t):
        raise ValueError("bad index")
    return v,f
