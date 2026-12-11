import json, tempfile, unittest
from pathlib import Path
from acquire_q4 import LIMIT, load_manifest, NAMES, REVISION, REPO

class WeightGateTest(unittest.TestCase):
    def test_exact_inventory(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"manifest.json"
            m={"repo":REPO,"revision":REVISION,"files":{n:"a"*64 for n in NAMES}}
            p.write_text(json.dumps(m))
            self.assertEqual(load_manifest(p)["files"],m["files"])
            m["files"]["ss_generator-q8_0.gguf"]="b"*64
            p.write_text(json.dumps(m))
            with self.assertRaises(ValueError):load_manifest(p)
    def test_scan_ceiling(self):
        self.assertLess(LIMIT,2**31)
        self.assertGreater(LIMIT,2_010_000_000)
        self.assertLess(LIMIT,2_300_000_000)
if __name__=="__main__":unittest.main()
