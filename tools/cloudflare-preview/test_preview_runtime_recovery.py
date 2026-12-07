import unittest
from build_runtime_bundle import preview_index_bytes

class PreviewRuntimeRecoveryTest(unittest.TestCase):
    def test_stage_defaults_only_when_shipped(self):
        raw = b'<html><head></head><body></body></html>'
        out = preview_index_bytes(raw, {"field/f1-daylight-v8.js", "field/f2-frost-v1.js"}, "abc").decode()
        self.assertIn("if(q.get('f1daylight')!=='0')window.KotamaF1Daylight=true;", out)
        self.assertIn("if(q.get('f2frost')!=='0')window.KotamaF2Frost=true;", out)
        self.assertNotIn("localStorage", out)
        self.assertEqual(preview_index_bytes(raw, set(), "abc"), raw)
    def test_versions_local_only(self):
        raw = b'<head><script src="./script.js?v=old"></script><link href="./style.css"><script src="https://example.org/lib.js"></script></head>'
        out = preview_index_bytes(raw, set(), "abc").decode()
        self.assertIn('./script.js?v=old&preview_rev=abc', out)
        self.assertIn('./style.css?preview_rev=abc', out)
        self.assertIn('src="https://example.org/lib.js"', out)

if __name__ == "__main__":
    unittest.main()
