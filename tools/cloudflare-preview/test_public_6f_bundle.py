import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import build_public_6f_bundle as b

class PublicBundleTest(unittest.TestCase):
    def test_later_and_unknown(self):
        for p in ["assets/3d/dungeons/b3_industrial_candidates/a.glb","assets/3d/dungeons/b4_dragonfire/a.glb",
                  "assets/3d/dungeons/b5_abyssal_star_realm/a.glb","assets/models/floor3/a.glb",
                  "assets/models/floor4/a.glb","assets/models/floor6/a.glb","assets/textures/floor4/a.jpg",
                  "assets/music/Final Battle Arc.mp3","assets/monsters/赤き魔炎を纏う魔王の舞.gif",
                  "assets/characters/gunner.svg","assets/serihu/ganner/拳銃をチャッと構える.mp3",
                  "assets/battle-backgrounds/floor-03-ruins.webp","assets/se/tekikoudou/ドラゴンの鳴き声1.mp3",
                  "field/field-3d-b3-city-v3.js","field/assets/b5v6/tex/wall_diff.jpg",
                  "preview/f3-ruins-v4-playtest.html","field/f3-city-v3-layout.js","admin-tools.js",
                  "shop-preview-art.js","assets/unknown/a.png","assets/3d/dungeons/b1_nature_v6_rejected/a.glb"]:
            with self.subTest(p=p): self.assertFalse(b.allowed(p))
    def test_early_shared(self):
        for p in [*b.REQUIRED,"assets/monsters/dragon.svg","assets/monsters/ookami.png",
                  "assets/3d/dungeons/b1_ancient_forest/models/test.glb",
                  "assets/models/floor2/ice-bridge-banks/v11/test.glb","preview/f1-foliage-coverage.js"]:
            with self.subTest(p=p): self.assertTrue(b.allowed(p))
    def test_copy_new_only_and_original_preserved(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);repo=root/"src";out=root/"dist"
            late="assets/3d/dungeons/b3_industrial_candidates/a.glb"
            files=b.REQUIRED|{late,"admin-tools.js"}
            for p in files:
                f=repo/p;f.parent.mkdir(parents=True,exist_ok=True)
                f.write_text("original",encoding="utf8")
            (repo/"index.html").write_text('\n'.join('<script src="./'+p+'"></script>' for p in
                ("field/f3-city-v3-layout.js","admin-tools.js","shop-preview-art.js"))+'\n<div>existing</div>',encoding="utf8")
            (repo/"release-scope.js").write_text('const isolated = ["A"].some(k => window[k] === true);',encoding="utf8")
            (repo/"script.js").write_text("initAdminTools();setupNavigation();",encoding="utf8")
            before={p:(repo/p).read_bytes() for p in files}
            with patch.object(b,"scan",return_value=(sorted(files),)):
                result=b.build(repo,out)
                self.assertEqual(result["excluded_count"],2)
                self.assertFalse((out/late).exists())
                self.assertEqual((out/"index.html").read_text().strip(),"<div>existing</div>")
                self.assertIn("tutorial-overlay",(out/"script.js").read_text())
                self.assertNotIn("initAdminTools",(out/"script.js").read_text())
                self.assertIn("const isolated = false",(out/"release-scope.js").read_text())
                with self.assertRaises(ValueError): b.build(repo,out)
                with self.assertRaises(ValueError): b.build(repo,repo/"unsafe")
            self.assertEqual(before,{p:(repo/p).read_bytes() for p in files})
    def test_fail_closed_if_anchor_changes(self):
        with self.assertRaises(ValueError): b.rewrite("release-scope.js","unrelated")
        with self.assertRaises(ValueError): b.rewrite("script.js","unrelated")
        with self.assertRaises(ValueError): b.rewrite("index.html","<html></html>")

if __name__=="__main__": unittest.main()
