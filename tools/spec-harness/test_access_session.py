import json
import os
from pathlib import Path
import tempfile
import unittest
from dataclasses import replace

from access_policy import Grant
from access_session import AccessSession

@unittest.skipUnless(os.name == "posix", "POSIX session")
class AccessSessionTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        base = Path(self.tmp.name).resolve()
        self.work = base / "work"
        self.audit = base / "audit"
        self.work.mkdir(mode=0o700)
        self.audit.mkdir(mode=0o700)
        (self.work / "docs").mkdir()
        (self.work / "docs" / "note.txt").write_bytes(b"fixture")
        (self.work / "other.txt").write_bytes(b"other")
        self.grant = Grant("gpt", "example/project", "spec/sample", "sample",
                           "a"*40, ("docs",), ())
        self.request = dict(agent="gpt", repo="example/project", branch="spec/sample",
                            task="sample", base_sha="a"*40, operation="file.read",
                            path="docs/note.txt")

    def test_end_to_end_and_resume(self):
        with AccessSession(self.grant,self.work,self.audit) as session:
            path = session.journal_path
            event,data = session.request(self.request)
            self.assertEqual((event["decision"],data),("allow",b"fixture"))
            event,data = session.request({**self.request,"path":"other.txt"})
            self.assertEqual((event["decision"],data),("deny",None))
        with AccessSession(self.grant,self.work,self.audit,resume=True) as session:
            self.assertEqual(session.journal_path,path)
            self.assertEqual(session.request(self.request)[1],b"fixture")
        records = [json.loads(line) for line in path.read_text().splitlines()]
        self.assertEqual([r["seq"] for r in records],[1,2,3])
        self.assertEqual([r["decision"] for r in records],["allow","deny","allow"])
        self.assertTrue(all(set(r)=={"seq","decision","reason","operation"} for r in records))

    def test_explicit_resume_required(self):
        with AccessSession(self.grant,self.work,self.audit) as session:
            session.request(self.request)
            path=session.journal_path
        before=path.read_bytes()
        with self.assertRaises(FileExistsError):
            AccessSession(self.grant,self.work,self.audit)
        self.assertEqual(path.read_bytes(),before)

    def test_separate_tasks(self):
        with AccessSession(self.grant,self.work,self.audit) as session:
            first=session.journal_path
        with AccessSession(replace(self.grant,task="second"),self.work,self.audit) as session:
            self.assertNotEqual(first,session.journal_path)
            self.assertIsNone(session.request(self.request)[1])

    def test_audit_not_inside_workspace(self):
        child=self.work/"audit"
        child.mkdir(mode=0o700)
        with self.assertRaises(ValueError):
            AccessSession(self.grant,self.work,child)

    def test_corrupt_record_stops_reopening(self):
        with AccessSession(self.grant,self.work,self.audit) as session:
            session.request(self.request)
            path=session.journal_path
        path.write_bytes(path.read_bytes()[:-1])
        with self.assertRaises(ValueError):
            AccessSession(self.grant,self.work,self.audit,resume=True)

    def test_closed_session(self):
        with AccessSession(self.grant,self.work,self.audit) as session:
            pass
        self.assertEqual(session.request(self.request)[0]["decision"],"deny")
        self.assertIsNone(session.request(self.request)[1])

if __name__=="__main__":
    unittest.main()
