"""Synthetic fixtures only; never touch private assets or user saves."""
import tempfile
import unittest
from pathlib import Path

import f3_normal_qa_entry as qa

INDEX = '''<!doctype html><html><head><title>コタマのぼうけん</title>
<script>if (window.self === window.top && (false)) {}</script>
<script src="./release-scope.js?v=fixture" defer></script></head>
<body><script>window.fixtureReady = true;</script></body></html>'''
SCOPE = '''const isolated=false;
const limited = !isolated;
const maxArea = limited ? 2 : 5;
window.fixtureScope = {limited,maxArea};'''
MIGRATION = 'window.fixtureMigration = true;'


class EntryTests(unittest.TestCase):
    def test_candidate_only_new_file(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            state = {"copied": []}
            qa.install(d, state)
            self.assertFalse((root / qa.PAGE).exists())
            (root / qa.MIGRATION).parent.mkdir(parents=True)
            (root / qa.MIGRATION).write_text(MIGRATION)
            (root / "field").mkdir()
            boot = root / "field/f3-v4-normal-bootstrap.js"
            boot.write_text("unrelated")
            (root / "index.html").write_text(INDEX)
            (root / "release-scope.js").write_text(SCOPE)
            with self.assertRaises(ValueError):
                qa.install(d, state)
            self.assertFalse((root / qa.PAGE).exists())
            boot.write_text(MIGRATION)
            qa.install(d, state)
            self.assertEqual(state, {"copied":[qa.PAGE],"normal_f3_qa_entry":True})
            self.assertEqual((root / "index.html").read_text(), INDEX)
            self.assertEqual((root / "release-scope.js").read_text(), SCOPE)
            with self.assertRaises(FileExistsError):
                qa.install(d, state)

    def test_guard_and_scope_in_inert_payload(self):
        page = qa.render(INDEX, SCOPE)
        self.assertIn("localStorage.length !== 0", page)
        self.assertIn("sessionStorage.getItem", page)
        self.assertIn("document.write(", page)
        self.assertIn("const maxArea = 3", page)
        self.assertIn("const limited = false", page)
        self.assertNotIn('src="./release-scope.js', page)
        self.assertNotIn("localStorage.clear", page)
        with self.assertRaises(ValueError):
            qa.render(INDEX, SCOPE.replace('!isolated','false'))
        with self.assertRaises(ValueError):
            qa.render(INDEX + INDEX, SCOPE)

if __name__ == "__main__":
    unittest.main()
