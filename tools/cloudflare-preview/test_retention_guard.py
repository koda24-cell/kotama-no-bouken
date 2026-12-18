"""Offline, synthetic Cloudflare inventory fixtures; no network or secrets."""
import os
import unittest
from unittest.mock import patch

import pages_gate as pg
import retention_guard as g

SHA = "a" * 40
RUN = "123"
def dep(id, protected=True, sha=SHA, run=RUN):
    return {"id": id, "deployment_trigger": {"metadata": {
        "commit_hash": sha, "commit_message": ("[protected]" if protected else "unprotected") + " run=" + run}},
        "latest_stage": {"status": "success"}}


class RetentionTests(unittest.TestCase):
    def test_snapshot_keeps_all_99(self):
        rows = {str(i): dep(str(i)) for i in range(99)}
        with patch.object(g, "inventory", return_value=("0", rows)):
            self.assertEqual(len(g.snapshot()["ids"]), 99)

    def test_snapshot_blocks_100(self):
        rows = {str(i): dep(str(i)) for i in range(100)}
        with patch.object(g, "inventory", return_value=("0", rows)):
            with self.assertRaisesRegex(ValueError, "retention limit"):
                g.snapshot()

    def test_unprotected_refused(self):
        with patch.object(g, "inventory", return_value=("old", {"old": dep("old", False)})):
            with self.assertRaisesRegex(ValueError, "non-protected"):
                g.snapshot()

    def test_inventory_incomplete_refused(self):
        with patch.object(pg, "project", return_value={"production_branch": g.BRANCH, "canonical_deployment": {"id": "old"}}), patch.object(pg, "deployments", return_value=[dep("other")]):
            with self.assertRaisesRegex(ValueError, "incomplete"):
                g.inventory()

    def test_unexpected_branch_refused(self):
        with patch.object(pg, "project", return_value={"production_branch": "another-site"}):
            with self.assertRaisesRegex(ValueError, "unexpected"):
                g.inventory()

    def test_verify_retains_all(self):
        with patch.object(g, "inventory", return_value=("new", {n: dep(n) for n in ("old", "older", "new")})):
            self.assertEqual(g.verify({"canonical":"old","ids":["old","older"]}, SHA, RUN), ("new", 2, 3))

    def test_verify_missing_old_refused(self):
        with patch.object(g, "inventory", return_value=("new", {"new": dep("new"),"old":dep("old")})):
            with self.assertRaisesRegex(ValueError, "missing"):
                g.verify({"canonical":"old","ids":["old","older"]}, SHA, RUN)

    def test_verify_wrong_run_refused(self):
        with patch.object(g, "inventory", return_value=("new", {"old":dep("old"),"new": dep("new", run="2")})):
            with self.assertRaisesRegex(ValueError, "exact run"):
                g.verify({"canonical":"old","ids":["old"]}, SHA, RUN)

    def test_verify_wrong_sha_refused(self):
        with patch.object(g, "inventory", return_value=("new", {"old":dep("old"),"new": dep("new", sha="b"*40)})):
            with self.assertRaisesRegex(ValueError, "exact run"):
                g.verify({"canonical":"old","ids":["old"]}, SHA, RUN)

    def test_rollback_retains_both(self):
        rows = {"old":dep("old"),"new":dep("new")}
        with patch.object(g,"inventory", side_effect=[("new",rows),("old",rows)]), patch.object(pg, "api") as api:
            self.assertIn("all deployments retained", g.rollback("old", SHA, RUN))
            api.assert_called_once_with("POST","/deployments/old/rollback")

    def test_rollback_no_mutation_if_already_old(self):
        with patch.object(g, "inventory", return_value=("old", {"old":dep("old")})), patch.object(pg,"api") as api:
            self.assertIn("already",g.rollback("old",SHA,RUN))
            api.assert_not_called()

    def test_rollback_refuses_unrelated_deployment(self):
        with patch.object(g,"inventory",return_value=("other", {"old":dep("old"),"other":dep("other",run="999")})), patch.object(pg,"api") as api:
            with self.assertRaisesRegex(ValueError,"outside this run"):
                g.rollback("old",SHA,RUN)
            api.assert_not_called()

    def test_delete_guard_blocks_before_network(self):
        with patch.dict(os.environ, {"KOTAMA_NO_DEPLOYMENT_DELETE":"1"}), patch.object(pg.urllib.request, "urlopen") as urlopen:
            with self.assertRaises(SystemExit):
                pg.api("DELETE","/deployments/test")
            urlopen.assert_not_called()


if __name__ == "__main__":
    unittest.main()
