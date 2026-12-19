"""Run from repo root: python -m unittest discover -s tools/cloudflare-preview -p test_normal_f3_integration.py"""
import copy
import json
import os
import tempfile
import unittest
from unittest.mock import patch

import normal_f3_integration as integration
import private_overlay


class IntegrationTests(unittest.TestCase):
    def layout(self):
        rows = ["#######", "#____B#", "#_____#", "#_____#", "#######"]
        return {"9F": {"rows": rows, "h": [[0]*len(r) for r in rows]}}

    def test_restore_exactly_one_save_lamp(self):
        data = self.layout()
        before = copy.deepcopy(data)
        result = integration.add_missing_save(data)
        self.assertEqual(sum(r.count("S") for r in result["9F"]["rows"]), 1)
        differences = [(a,b) for old,new in zip(before["9F"]["rows"],result["9F"]["rows"])
                       for a,b in zip(old,new) if a!=b]
        self.assertEqual(differences, [("_","S")])
        self.assertEqual(before["9F"]["h"], result["9F"]["h"])
        self.assertEqual(integration.add_missing_save(result), result)

    def test_height_anchors_preserve_independent_fallback(self):
        fallback = "const wantV4=window.KotamaF3Normal?.use()??(window.KotamaRuinsV4Playtest===true);"
        combined = "window.KotamaCityV3Playtest===true||window.KotamaRuinsV4Playtest===true"
        source = fallback + "\n" + "\n".join([combined] * 3)
        result = integration.replace_height_predicates(source)
        self.assertTrue(result.startswith(fallback + "\n"))
        self.assertEqual(result.count("window.KotamaF3Normal?.use()"), 4)
        self.assertNotIn(combined, result)
        with self.assertRaises(ValueError):
            integration.replace_height_predicates(source + "\n" + combined)

    def test_existing_save_preserved(self):
        data = self.layout()
        data["9F"]["rows"][2] = "#S____#"
        before = copy.deepcopy(data)
        self.assertEqual(integration.add_missing_save(data), before)

    def test_no_candidate_stops(self):
        data = {"9F":{"rows":["#####","#_B##","#####"],"h":[[0]*5 for _ in range(3)]}}
        with self.assertRaises(ValueError):
            integration.add_missing_save(data)

    def test_duplicate_or_missing_anchor_stops(self):
        for source in ("abc", "xx"):
            with self.assertRaises(ValueError):
                integration.once(source,"x","z")
        self.assertEqual(integration.once("axb","x","z"),"azb")

    def test_private_overlay_version_hunk_preserves_neighbours(self):
        before = '  <script src="./field/example.js?v=old" defer></script>'
        after = '  <script src="./field/example.js?v=overlay" defer></script>'
        prev = '  <script src="./field/prev.js?v=old" defer></script>'
        next_old = '  <script src="./field/next.js?v=old" defer></script>'
        next_new = next_old.replace("=old", "=release")
        hunk = [[(" ", prev), ("-", before), ("+", after), (" ", next_old)]]
        self.assertEqual(private_overlay.apply_hunks("\n".join((prev, before, next_new)), hunk),
                         "\n".join((prev, after, next_new)))
        for source, patch in (
            ("\n".join((before, before, next_new)), hunk),
            ("\n".join((prev, after, next_new)), hunk),
            ("\n".join((prev, before, next_new)),
             [[(" ", prev), ("-", before), ("+", after.replace("example.js","different.js")), (" ", next_old)]]),
            ("\n".join((prev, before, next_new)),
             [[(" ", prev), ("-", before), ("+", after), ("+", "extra"), (" ", next_old)]])
        ):
            with self.assertRaises(ValueError):
                private_overlay.apply_hunks(source, patch)

    def test_failed_private_overlay_blocks_deployment(self):
        with tempfile.TemporaryDirectory() as d:
            state = os.path.join(d,"state.json")
            with open(state,"w") as f:
                json.dump({"ok":False,"copied":[]},f)
            with self.assertRaises(RuntimeError):
                private_overlay.cmd_finish(d,d,state,os.path.join(d,"report.json"))

    def test_bootstrap_is_generated_not_shipped_as_source(self):
        data = self.layout()
        code = integration.bootstrap(data)
        self.assertIn("f3-layout-v4", code)
        self.assertIn("setData(data)", code)
        self.assertIn("legacyProgress()", code)

if __name__ == "__main__":
    unittest.main()
