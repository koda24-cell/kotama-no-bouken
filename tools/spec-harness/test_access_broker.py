import os
from pathlib import Path
import tempfile
import unittest

from access_policy import Grant
from access_broker import ReadBroker, MAX_BYTES

@unittest.skipUnless(os.name == "posix", "POSIX adapter")
class BrokerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / "approved").mkdir()
        (self.root / "approved" / "note.txt").write_bytes(b"sample")
        (self.root / "other.txt").write_bytes(b"outside scope")
        self.grant = Grant("gpt","example/project","spec/example","example",
                           "a"*40,("approved",),())
        self.events = []
        fd = os.open(self.root, os.O_RDONLY | os.O_DIRECTORY)
        try:
            self.broker = ReadBroker(fd,self.grant,self.events.append)
        finally:
            os.close(fd)
        self.addCleanup(self.broker.close)

    def read(self,path):
        return self.broker.read(dict(agent="gpt",repo="example/project",
             branch="spec/example",task="example",base_sha="a"*40,
             operation="file.read",path=path))

    def test_permitted_read(self):
        event,data = self.read("approved/note.txt")
        self.assertEqual(event["decision"],"allow")
        self.assertEqual(data,b"sample")
        self.assertEqual(self.events,[event])
        self.assertEqual(set(event),{"decision","reason","operation"})

    def test_outside_scope(self):
        event,data = self.read("other.txt")
        self.assertEqual(event["decision"],"deny")
        self.assertIsNone(data)

    def test_directory_not_readable_as_file(self):
        event,data = self.read("approved")
        self.assertEqual(event["decision"],"deny")
        self.assertIsNone(data)

    def test_link_not_followed(self):
        (self.root/"approved"/"alias.txt").symlink_to(self.root/"other.txt")
        event,data = self.read("approved/alias.txt")
        self.assertEqual(event["decision"],"deny")
        self.assertIsNone(data)

    def test_large_file(self):
        (self.root/"approved"/"large.txt").write_bytes(b"a"*(MAX_BYTES+1))
        event,data = self.read("approved/large.txt")
        self.assertEqual(event["decision"],"deny")
        self.assertIsNone(data)

    def test_closed_broker(self):
        self.broker.close()
        event,data = self.read("approved/note.txt")
        self.assertEqual(event["decision"],"deny")
        self.assertIsNone(data)

    def test_audit_error_stops_delivery(self):
        def unavailable(event):
            raise RuntimeError("unavailable")
        fd=os.open(self.root,os.O_RDONLY | os.O_DIRECTORY)
        try:
            with ReadBroker(fd,self.grant,unavailable) as broker:
                event,data=broker.read(dict(agent="gpt",repo="example/project",
                    branch="spec/example",task="example",base_sha="a"*40,
                    operation="file.read",path="approved/note.txt"))
        finally:
            os.close(fd)
        self.assertEqual(event["reason"],"audit_unavailable")
        self.assertIsNone(data)

if __name__ == "__main__":
    unittest.main()
