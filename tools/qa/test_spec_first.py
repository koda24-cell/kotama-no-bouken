import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from spec_first import HEADINGS, check, index_errors

SPEC = "# Test\n" + "".join(f"## {h}\ncontent\n" for h in HEADINGS)
RECORD = "docs/specs/demo/SPEC.md"
BODY = "Spec-record: " + RECORD

class SpecTest(unittest.TestCase):
    def setUp(self):
        self.old = Path.cwd()
        self.tmp = tempfile.TemporaryDirectory()
        os.chdir(self.tmp.name)
        self.addCleanup(self.tmp.cleanup)
        self.addCleanup(os.chdir, self.old)
        self.git("init", "-q")
        self.git("config", "user.email", "test@example.invalid")
        self.git("config", "user.name", "test")
        self.base = self.commit("README.md", "base")
    def git(self, *args):
        return subprocess.check_output(["git", *args], text=True).strip()
    def commit(self, path, content):
        p = Path(path)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(content, encoding="utf-8")
        self.git("add", ".")
        self.git("commit", "-qm", "fixture")
        return self.git("rev-parse", "HEAD")
    def test_spec_first(self):
        self.commit(RECORD, SPEC)
        head = self.commit("game.js", "const a = 1;")
        self.assertEqual(check(self.base, head, BODY), [])
    def test_reuse(self):
        base = self.commit(RECORD, SPEC)
        head = self.commit("game.js", "const a = 1;")
        self.assertEqual(check(base, head, BODY), [])
    def test_missing(self):
        head = self.commit("game.js", "const a = 1;")
        self.assertTrue(check(self.base, head, ""))
    def test_late(self):
        self.commit("game.js", "const a = 1;")
        head = self.commit(RECORD, SPEC)
        self.assertTrue(check(self.base, head, BODY))
    def test_invalid_path(self):
        head = self.commit("game.js", "const a = 1;")
        self.assertTrue(check(self.base, head, "Spec-record: ../x"))
    def test_incomplete(self):
        self.commit(RECORD, "# incomplete")
        head = self.commit("game.js", "const a = 1;")
        self.assertTrue(check(self.base, head, BODY))
    def test_docs_only(self):
        head = self.commit(RECORD, SPEC)
        self.assertEqual(check(self.base, head, ""), [])
    def test_index(self):
        self.commit("docs/SPEC_INDEX.md", "[missing](missing.md)")
        self.assertTrue(index_errors(Path(".")))
        self.commit("docs/missing.md", "exists")
        self.assertEqual(index_errors(Path(".")), [])

if __name__ == "__main__":
    unittest.main()
