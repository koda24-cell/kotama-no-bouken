import unittest
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from qa_report_summary import summarize, MAX_BYTES

H, B, S = "a"*40, "b"*40, "c"*64

def report(*rows):
    return {"format":2, "head":H, "base":B, "spec_sha256":S, "checks":list(rows)}

def row(check="harness-tests", status="passed", **kw):
    return {"check":check,"status":status,"mode":"local",**kw}

class CompactReportTests(unittest.TestCase):
    def test_pass(self):
        out, code = summarize(report(row()), H, B, S)
        self.assertEqual(code, 0)
        self.assertEqual(out["counts"]["passed"], 1)
        self.assertEqual(out["unit"], "check_groups")
    def test_failure_and_log_not_forwarded(self):
        out, code = summarize(report(row(status="failed", reason="SECRET_LOG"*50000)), H, B, S)
        self.assertEqual(code, 1)
        self.assertNotIn("SECRET_LOG", json.dumps(out))
        self.assertLess(len(json.dumps(out)), 2048)
    def test_incomplete(self):
        for status in ("not_checked","running","blocked"):
            with self.subTest(status=status):
                out, code = summarize(report(row(status=status)), H, B, S)
                self.assertNotEqual(code, 0)
                self.assertEqual(out["counts"][status], 1)
    def test_reject_identity_mismatch(self):
        for identity in (("d"*40,B,S),(H,"d"*40,S),(H,B,"d"*64)):
            with self.assertRaises(ValueError):
                summarize(report(row()), *identity)
    def test_invalid_rows(self):
        for data in (report(),report(row(),row()),report(row("arbitrary")),report(row(status="skipped")),report(row("human-review")),report(None)):
            with self.assertRaises(ValueError):
                summarize(data,H,B,S)
    def test_missing_base(self):
        data = report(row())
        del data["base"]
        with self.assertRaises(ValueError):
            summarize(data,H,None,S)
    def test_cli_oversize(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/"report.json"
            path.write_bytes(b"x"*(MAX_BYTES+1))
            res = subprocess.run([sys.executable,"-B",str(Path(__file__).with_name("qa_report_summary.py")),"--report",str(path),"--head",H,"--base",B,"--spec-sha256",S],capture_output=True,text=True)
            self.assertEqual(res.returncode,1)
            self.assertEqual(json.loads(res.stdout)["status"],"blocked")

if __name__ == "__main__":
    unittest.main()
