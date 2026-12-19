"""Offline fixtures; no private assets, Cloudflare, or user saves."""
import tempfile
import unittest
from pathlib import Path
from preview_info import render


class PreviewInfoTests(unittest.TestCase):
    def setUp(self):
        self.src = {"development": "a"*40, "mode": "label", "result_tree": "b"*40,
                    "included": [{"number": 10, "title": "<test>", "head": "c"*40}],
                    "skipped": [{"number": 11, "title": "x", "reason": "<conflict>"}]}
        self.bun = {"file_count": 3, "total_bytes": 1000}

    def test_revision_and_full_shas(self):
        with tempfile.TemporaryDirectory() as tmp:
            site = Path(tmp)
            (site/"preview").mkdir()
            for page in ("f3-city-v3-playtest.html", "f3-ruins-v4-playtest.html"):
                (site/"preview"/page).write_text("fixture")
            page = render(self.src, self.bun, {"ok": True, "map_revision": "fix5-20261201",
                          "copied": ["private-file-that-must-not-leak"]}, site, "fixture")
            for value in ("a"*40, "b"*40, "c"*40, "fix5-20261201", "霧に沈む遺跡街",
                          "f3-city-v3-playtest.html", "f3-ruins-v4-playtest.html", "&lt;test&gt;",
                          "&lt;conflict&gt;", "旧版探索済みセーブは旧版を維持"):
                self.assertIn(value, page)
            self.assertNotIn("private-file-that-must-not-leak", page)

    def test_release_boundary_and_separate_v4(self):
        with tempfile.TemporaryDirectory() as tmp:
            site = Path(tmp)
            (site/"release-scope.js").write_text("fixture")
            (site/"preview").mkdir()
            (site/"preview/f3-ruins-v4-playtest.html").write_text("fixture")
            page = render(self.src, self.bun, {"ok": True, "map_revision": "fixture"}, site, "fixture")
            self.assertIn("公開予定範囲は第2階層6Fまで", page)
            self.assertIn("第3層以降は専用試遊でのみ確認可能", page)
            self.assertIn('href="/preview/f3-ruins-v4-playtest.html"', page)
            self.assertNotIn("初回進入時V4を選択", page)

    def test_verified_normal_qa_link_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            site = Path(tmp)
            (site/"preview").mkdir()
            (site/"preview/f3-ruins-v4-playtest.html").write_text("fixture")
            overlay = {"ok":True,"map_revision":"fixture","normal_f3_qa_entry":True}
            self.assertNotIn('href="/f3-normal-qa.html"',render(self.src,self.bun,overlay,site,"fixture"))
            (site/"f3-normal-qa.html").write_text("fixture")
            self.assertIn('href="/f3-normal-qa.html"',render(self.src,self.bun,overlay,site,"fixture"))
            self.assertNotIn('href="/f3-normal-qa.html"',render(self.src,self.bun,dict(overlay,normal_f3_qa_entry=False),site,"fixture"))

    def test_no_unverified_v4_link(self):
        with tempfile.TemporaryDirectory() as tmp:
            site = Path(tmp)
            for overlay in ({"ok": False}, {"ok": True}, {"ok": True, "map_revision": "fix5-20261201"}):
                page = render(self.src, self.bun, overlay, site, "fixture")
                self.assertNotIn('href="/preview/f3-ruins-v4-playtest.html"', page)
            (site/"preview").mkdir()
            (site/"preview/f3-ruins-v4-playtest.html").write_text("fixture")
            for overlay in ({"ok": False, "map_revision": "fix5-20261201"},
                            {"ok": True, "map_revision": "<script>"}):
                page = render(self.src, self.bun, overlay, site, "fixture")
                self.assertNotIn('href="/preview/f3-ruins-v4-playtest.html"', page)
                self.assertNotIn("<script>", page)

    def test_missing_sha_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                render(dict(self.src, development="abc"), self.bun, {}, Path(tmp), "fixture")


if __name__ == "__main__":
    unittest.main()

