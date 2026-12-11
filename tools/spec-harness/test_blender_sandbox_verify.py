import json
from pathlib import Path
import struct
import tempfile
import unittest
import zlib

import blender_sandbox_verify as v

def chunk(kind, payload):
    return struct.pack(">I", len(payload)) + kind + payload + struct.pack(">I", zlib.crc32(kind+payload))

def image(value):
    header = struct.pack(">IIBBBBB", 256, 256, 8, 2, 0, 0, 0)
    # Valid RGB scanlines.
    pixels = (b"\x00" + bytes([value, 50, 100])*256)*256
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR",header) + chunk(b"IDAT",zlib.compress(pixels)) + chunk(b"IEND",b"")

def model():
    doc = json.dumps({"asset":{"version":"2.0"},"meshes":[{"primitives":[]}],"buffers":[{"byteLength":4}]}).encode()
    doc += b" " * (-len(doc) % 4)
    return struct.pack("<4sII",b"glTF",2,28+len(doc)+4) + struct.pack("<I4s",len(doc),b"JSON") + doc + struct.pack("<I4s",4,b"BIN\x00") + b"\x00"*4

class VerifyTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root/"fixture.glb").write_bytes(model())
        for name, val in zip(("front.png","side.png","angle.png"),(10,20,30)):
            (self.root/name).write_bytes(image(val))

    def test_success(self):
        record = v.verify(self.root)
        self.assertEqual(record["status"],"NOT_APPROVED")
        self.assertEqual(set(record["files"]),v.EXPECTED)

    def test_missing(self):
        (self.root/"front.png").unlink()
        with self.assertRaises(ValueError):
            v.verify(self.root)

    def test_extra(self):
        (self.root/"extra.txt").touch()
        with self.assertRaises(ValueError):
            v.verify(self.root)

    def test_bad_png(self):
        p = self.root/"front.png"
        data = bytearray(p.read_bytes())
        data[-1] ^= 1
        p.write_bytes(data)
        with self.assertRaises(ValueError):
            v.verify(self.root)

    def test_bad_glb(self):
        p = self.root/"fixture.glb"
        p.write_bytes(p.read_bytes()[:-1])
        with self.assertRaises(ValueError):
            v.verify(self.root)

    def test_duplicate(self):
        (self.root/"front.png").write_bytes((self.root/"side.png").read_bytes())
        with self.assertRaises(ValueError):
            v.verify(self.root)

    def test_link(self):
        p = self.root/"front.png"
        p.unlink()
        p.symlink_to(self.root/"side.png")
        with self.assertRaises(ValueError):
            v.verify(self.root)

if __name__ == "__main__":
    unittest.main()
