import os
from pathlib import Path
import subprocess
import tempfile
import unittest

import agent_workspace as workspace

@unittest.skipUnless(os.name == "posix", "POSIX workspace pilot")
class AgentWorkspaceTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.base = Path(self.tmp.name)
        self.source = self.base / "source"
        self.root = self.base / "tasks"
        self.source.mkdir()
        self.root.mkdir(mode=0o700)
        self.git(self.source, "init", "--template=")
        (self.source / "fixture.txt").write_text("original\n")
        self.git(self.source, "add", "fixture.txt")
        self.git(self.source, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
                 "-c", "commit.gpgsign=false", "commit", "-m", "fixture")
        self.sha = self.git(self.source, "rev-parse", "HEAD").strip()
        (self.source / "fixture.txt").write_text("uncommitted\n")
        (self.source / "untracked.txt").write_text("not copied\n")

    def git(self, cwd, *args):
        return subprocess.check_output(["git", "-c", "core.hooksPath=/dev/null", *args],
                                       cwd=cwd, text=True, stderr=subprocess.DEVNULL)

    def create(self, agent="gpt", task="test"):
        return workspace.create(self.source, self.root, agent, task, self.sha)

    def test_four_independent_copies(self):
        copies = [self.create(a) for a in workspace.AGENTS]
        for agent, copy in zip(workspace.AGENTS, copies):
            self.assertEqual(self.git(copy, "rev-parse", "HEAD").strip(), self.sha)
            self.assertEqual(self.git(copy, "branch", "--show-current").strip(),
                             "workspace/" + agent + "/test")
            self.assertEqual(self.git(copy, "remote").strip(), "")
            self.assertFalse((copy / ".git/objects/info/alternates").exists())
            self.assertFalse((copy / "untracked.txt").exists())
            self.assertEqual((copy / "fixture.txt").read_text(), "original\n")
        (copies[0] / "fixture.txt").write_text("GPT only\n")
        self.git(copies[0], "add", "fixture.txt")
        for copy in copies[1:]:
            self.assertEqual((copy / "fixture.txt").read_text(), "original\n")
            self.assertEqual(self.git(copy, "status", "--porcelain").strip(), "")
        self.assertEqual((self.source / "fixture.txt").read_text(), "uncommitted\n")

    def test_duplicate_preserves_existing(self):
        target = self.create()
        (target / "keep.txt").write_text("keep")
        with self.assertRaises(FileExistsError):
            self.create()
        self.assertEqual((target / "keep.txt").read_text(), "keep")

    def test_bad_identifiers(self):
        for agent, task, sha in (("other", "test", self.sha), ("gpt", "../escape", self.sha),
                                 ("gpt", "test", "HEAD")):
            with self.subTest(agent=agent, task=task), self.assertRaises(ValueError):
                workspace.create(self.source, self.root, agent, task, sha)
        self.assertEqual(list(self.root.iterdir()), [])

    def test_overlapping_root(self):
        with self.assertRaises(ValueError):
            workspace.create(self.source, self.source, "gpt", "test", self.sha)

    def test_symlink_in_commit_rejected(self):
        (self.source / "link").symlink_to("/tmp")
        self.git(self.source, "add", "link")
        self.git(self.source, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
                 "-c", "commit.gpgsign=false", "commit", "-m", "link")
        self.sha = self.git(self.source, "rev-parse", "HEAD").strip()
        with self.assertRaises(ValueError):
            self.create()

if __name__ == "__main__":
    unittest.main()
