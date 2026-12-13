"""Verify fixed sandbox smoke output before it can become a review artifact."""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import zlib

EXPECTED = {"fixture.glb", "front.png", "side.png", "angle.png"}
MAX_BYTES = 16 * 1024 * 1024

def require(condition, message):
    if not condition:
        raise ValueError(message)

def png(data):
    require(data.startswith(b"\x89PNG\r\n\x1a\n"), "PNG signature")
    pos = 8
    kinds = []
    while pos + 12 <= len(data):
        size, kind = struct.unpack_from(">I4s", data, pos)
        end = pos + 12 + size
        require(end <= len(data), "truncated PNG chunk")
        payload = data[pos+8:end-4]
        require(zlib.crc32(kind + payload) == struct.unpack_from(">I", data, end-4)[0], "PNG CRC")
        if not kinds:
            require(kind == b"IHDR" and size == 13, "PNG header")
            require(struct.unpack_from(">II", payload) == (256, 256), "PNG dimensions")
        kinds.append(kind)
        pos = end
        if kind == b"IEND":
            require(size == 0 and pos == len(data), "PNG trailing data")
            break
    require(kinds and kinds[-1] == b"IEND" and b"IDAT" in kinds, "PNG image data")

def glb(data):
    require(len(data) >= 20, "GLB truncated")
    magic, version, length = struct.unpack_from("<4sII", data)
    require(magic == b"glTF" and version == 2 and length == len(data), "GLB header")
    size, kind = struct.unpack_from("<I4s", data, 12)
    require(kind == b"JSON" and size % 4 == 0 and 20 + size + 8 <= len(data), "GLB JSON chunk")
    doc = json.loads(data[20:20+size])
    require(doc.get("asset", {}).get("version") == "2.0" and bool(doc.get("meshes")), "GLB mesh")
    require(all("uri" not in item for item in doc.get("buffers", []) + doc.get("images", [])), "external URI")
    binary_size, binary_kind = struct.unpack_from("<I4s", data, 20+size)
    require(binary_kind == b"BIN\x00" and binary_size > 0 and 28+size+binary_size == len(data), "GLB binary chunk")

def verify(root):
    root = Path(root)
    require(root.is_dir() and not root.is_symlink(), "invalid output root")
    require({p.name for p in root.iterdir()} == EXPECTED, "unexpected output set")
    files = {}
    for name in sorted(EXPECTED):
        p = root / name
        require(p.is_file() and not p.is_symlink() and p.stat().st_nlink == 1, "unsafe output")
        require(100 < p.stat().st_size <= MAX_BYTES, "output size")
        data = p.read_bytes()
        (png if name.endswith(".png") else glb)(data)
        files[name] = {"bytes":len(data), "sha256":hashlib.sha256(data).hexdigest()}
    require(len({files[n]["sha256"] for n in EXPECTED if n.endswith(".png")}) == 3, "duplicate camera images")
    return {"status":"NOT_APPROVED","blender":"5.3.0","files":files}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("output", type=Path)
    p.add_argument("manifest", type=Path)
    args = p.parse_args()
    result = verify(args.output)
    with args.manifest.open("x", encoding="utf-8") as stream:
        json.dump(result, stream, indent=2)
    print("BLENDER_SANDBOX_OUTPUT_VERIFIED", len(result["files"]))

if __name__ == "__main__":
    main()
