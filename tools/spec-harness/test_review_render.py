import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "tools/review"))
import review_render as rr  # noqa: E402

JOB = {
    "script": "tools/floor6/demo.py",
    "output_dir": "render-output/floor6/demo",
    "review_dir": "docs/3d/f6-demo",
    "review": {"id": "f6-demo", "floor": 6, "title": "第6層 デモ", "design": "docs/3d/plan.md"},
}


def run(root, *args):
    subprocess.run(["git", "-C", str(root), *args], check=True, capture_output=True)


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        run(self.root, "init", "-q", "-b", "work")
        run(self.root, "config", "user.email", "t@example.com")
        run(self.root, "config", "user.name", "Tester")
        self.write("tools/floor6/demo.py", "print(1)\n")
        self.write("docs/3d/scene-review-index.json", json.dumps({"schema": {}, "reviews": []}) + "\n")
        self.commit("base")
        self.base = self.head()

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, rel, text, binary=False):
        p = self.root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(text) if binary else p.write_text(text, encoding="utf-8")

    def commit(self, msg):
        run(self.root, "add", "-A")
        run(self.root, "commit", "-q", "-m", msg)

    def head(self):
        return subprocess.check_output(["git", "-C", str(self.root), "rev-parse", "HEAD"], text=True).strip()

    def job(self, name="f6-demo", **override):
        self.write(f"render-jobs/{name}.json", json.dumps({**JOB, **override}))


class PlanTests(Base):
    def test_job_file_change_selects_job(self):
        self.job()
        self.commit("job")
        self.assertEqual([j["name"] for j in rr.plan(self.root, self.base, self.head())], ["f6-demo"])

    def test_script_change_selects_and_unrelated_change_skips(self):
        self.job()
        self.commit("job")
        after_job = self.head()
        self.write("tools/floor6/demo.py", "print(2)\n")
        self.commit("script")
        self.assertEqual(len(rr.plan(self.root, after_job, self.head())), 1)
        self.write("tools/other.py", "x = 1\n")
        self.commit("other")
        before = self.head()
        self.write("tools/other.py", "x = 2\n")
        self.commit("other2")
        self.assertEqual(rr.plan(self.root, before, self.head()), [])
        self.write("tools/review/review_render.py", "# changed\n")
        self.commit("automation")
        self.assertEqual(len(rr.plan(self.root, before, self.head())), 1)

    def test_new_branch_without_merge_base_considers_all(self):
        self.job()
        self.commit("job")
        self.assertEqual(len(rr.plan(self.root, "0" * 40, self.head())), 1)

    def test_invalid_jobs_are_rejected(self):
        bad = [
            {"script": "../evil.py"},
            {"script": "tools/missing.py"},
            {"output_dir": "docs/out"},
            {"review_dir": "assets/models/x"},
            {"review": {"id": "x", "floor": 9, "title": "t"}},
            {"review": {"id": "x", "floor": 6}},
        ]
        for override in bad:
            with self.subTest(override=override):
                self.job(**override)
                with self.assertRaises(rr.JobError):
                    rr.load_job(self.root, "render-jobs/f6-demo.json")
        with self.assertRaises(rr.JobError):
            rr.load_job(self.root, "render-jobs/Bad_Name.json")

    def test_only_unknown_job_is_rejected(self):
        self.job()
        self.commit("job")
        with self.assertRaises(rr.JobError):
            rr.plan(self.root, "", self.head(), only="nope")


class SaveRegisterTests(Base):
    def artifact(self, run_id="77", infected=0, version="V2", status="NOT_APPROVED", name="f6-demo"):
        art = self.root.parent / f"{self.root.name}-art" / rr.ARTIFACT.format(run=run_id, name=name)
        out = art / JOB["output_dir"]
        out.mkdir(parents=True, exist_ok=True)
        (out / "angle.png").write_bytes(b"\x89PNG demo")
        (out / "demo.glb").write_bytes(b"glTF demo")
        (out / "notes.txt").write_text("not copied")
        manifest = {"status": status}
        if version:
            manifest["version"] = version
        (out / "manifest.json").write_text(json.dumps(manifest))
        (art / "qa/security").mkdir(parents=True, exist_ok=True)
        (art / "qa/security/output.log").write_text(f"----------- SCAN SUMMARY -----------\nInfected files: {infected}\n")
        return art.parent

    def test_save_then_register_is_idempotent(self):
        self.job()
        self.commit("job")
        arts = self.artifact()
        jobs = [{"name": "f6-demo"}]
        [res] = rr.save(self.root, jobs, arts, "77")
        self.assertEqual((res["status"], res["dir"], res["version"]), ("saved", "docs/3d/f6-demo/v2", "V2"))
        saved = self.root / "docs/3d/f6-demo/v2"
        self.assertEqual(sorted(p.name for p in saved.iterdir()),
                         ["SHA256SUMS.txt", "angle.png", "demo.glb", "manifest.json", "run.json"])
        with self.assertRaises(rr.JobError):
            rr.register(self.root, rr.load_job(self.root, "render-jobs/f6-demo.json"), res["dir"], "V2")
        self.commit("renders")
        images_sha = self.head()
        job = rr.load_job(self.root, "render-jobs/f6-demo.json")
        self.assertTrue(rr.register(self.root, job, res["dir"], "V2", pr=12, author="Claude", now="t1"))
        entry = json.loads((self.root / rr.INDEX).read_text())["reviews"][0]
        self.assertEqual((entry["source_sha"], entry["pr"], entry["approval"], entry["author"]),
                         (images_sha, 12, "NOT_APPROVED", "Claude"))
        self.assertEqual(entry["images"], [{"path": "docs/3d/f6-demo/v2/angle.png", "label": "斜め"}])
        self.assertIn({"label": "制作コード", "path": "tools/floor6/demo.py"}, entry["assets"])
        self.assertFalse(rr.register(self.root, job, res["dir"], "V2", author="Claude", now="t2"))
        self.assertEqual(rr.save(self.root, jobs, arts, "77")[0]["status"], "exists")

    def test_single_artifact_extracted_flat(self):
        self.job()
        self.commit("job")
        nested = self.artifact(run_id="8")
        flat = self.root.parent / f"{self.root.name}-flat"
        (nested / rr.ARTIFACT.format(run="8", name="f6-demo")).rename(flat)
        self.assertEqual(rr.save(self.root, [{"name": "f6-demo"}], flat, "8")[0]["status"], "saved")

    def test_save_rejects_unsafe_or_unapproved_outputs(self):
        self.job()
        self.commit("job")
        for kwargs in ({"infected": 1}, {"status": "APPROVED"}):
            with self.subTest(kwargs=kwargs):
                arts = self.artifact(run_id="9", **kwargs)
                with self.assertRaises(rr.JobError):
                    rr.save(self.root, [{"name": "f6-demo"}], arts, "9")

    def test_missing_render_and_versionless_manifest(self):
        self.job()
        self.commit("job")
        empty = self.root.parent / f"{self.root.name}-none"
        self.assertEqual(rr.save(self.root, [{"name": "f6-demo"}], empty, "5")[0]["status"], "missing")
        arts = self.artifact(run_id="6", version=None)
        res = rr.save(self.root, [{"name": "f6-demo"}], arts, "6")[0]
        self.assertEqual((res["dir"], res["version"]), ("docs/3d/f6-demo/run-6", "run-6"))

    def test_register_keeps_existing_pr_and_refuses_approved_entries(self):
        self.job()
        self.write("docs/3d/f6-demo/v1/top.png", b"png", binary=True)
        self.commit("v1")
        job = rr.load_job(self.root, "render-jobs/f6-demo.json")
        rr.register(self.root, job, "docs/3d/f6-demo/v1", "V1", pr=3, now="t")
        self.write("docs/3d/f6-demo/v1/front.png", b"png", binary=True)
        self.commit("more")
        self.assertTrue(rr.register(self.root, job, "docs/3d/f6-demo/v1", "V1", pr=None, now="t"))
        data = json.loads((self.root / rr.INDEX).read_text())
        self.assertEqual(data["reviews"][0]["pr"], 3)
        data["reviews"][0]["approval"] = "APPROVED"
        (self.root / rr.INDEX).write_text(json.dumps(data))
        with self.assertRaises(rr.JobError):
            rr.register(self.root, job, "docs/3d/f6-demo/v1", "V1", now="t")


class WiringTests(unittest.TestCase):
    def test_workflow_and_rules_are_wired(self):
        wf = (REPO / ".github/workflows/review-render.yml").read_text(encoding="utf-8")
        self.assertIn("branches-ignore: [main, development]", wf)
        self.assertIn("shared-blender53-render.yml@development", wf)
        self.assertIn("tools/review/review_render.py", wf)
        self.assertNotIn("assets/", wf)
        agents = (REPO / "AGENTS.md").read_text(encoding="utf-8")
        self.assertIn("review/<name>", agents)
        self.assertIn("docs/agent-guides/review-render.md", agents)
        guide = (REPO / "docs/agent-guides/3d.md").read_text(encoding="utf-8")
        self.assertIn("目的別に読む資料", guide)


if __name__ == "__main__":
    unittest.main()
