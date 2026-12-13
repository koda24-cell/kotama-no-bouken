import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import access_audit as a

EVENT = {"decision":"allow", "reason":"scoped_file_operation", "operation":"file.read"}

@unittest.skipUnless(os.name == "posix", "POSIX journal")
class AuditTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "audit.jsonl"

    def test_append_and_resume(self):
        with a.AuditJournal(self.path) as journal:
            journal(EVENT)
            journal(EVENT)
            self.assertEqual(journal.count, 2)
        with a.AuditJournal(self.path, resume=True) as journal:
            self.assertEqual(journal.count, 2)
            journal(EVENT)
        self.assertEqual(a.verify(self.path.read_bytes()), 3)

    def test_existing_file_preserved(self):
        with a.AuditJournal(self.path) as journal:
            journal(EVENT)
        before = self.path.read_bytes()
        with self.assertRaises(FileExistsError):
            a.AuditJournal(self.path)
        self.assertEqual(self.path.read_bytes(), before)

    def test_extra_field_rejected(self):
        with a.AuditJournal(self.path) as journal:
            with self.assertRaises(ValueError):
                journal({**EVENT, "note": "sample"})
            self.assertEqual(journal.count, 0)
        self.assertEqual(self.path.read_bytes(), b"")

    def test_incomplete_record_stops_resume(self):
        with a.AuditJournal(self.path) as journal:
            journal(EVENT)
        before = self.path.read_bytes()[:-1]
        self.path.write_bytes(before)
        with self.assertRaises(ValueError):
            a.AuditJournal(self.path, resume=True)
        self.assertEqual(self.path.read_bytes(), before)

    def test_sequence_check(self):
        with self.assertRaises(ValueError):
            a.verify(a.encode(2, EVENT))

    def test_capacity_stops_writes(self):
        with a.AuditJournal(self.path) as journal:
            journal(EVENT)
            before = self.path.read_bytes()
            with patch.object(a, "MAX_BYTES", len(before)):
                with self.assertRaises(ValueError):
                    journal(EVENT)
            with self.assertRaises(RuntimeError):
                journal(EVENT)
            self.assertEqual(self.path.read_bytes(), before)

    def test_single_writer(self):
        with a.AuditJournal(self.path):
            with self.assertRaises(OSError):
                a.AuditJournal(self.path, resume=True)

    def test_closed_journal(self):
        with a.AuditJournal(self.path) as journal:
            pass
        with self.assertRaises(RuntimeError):
            journal(EVENT)

if __name__ == "__main__":
    unittest.main()
