import contextlib
import io
import unittest
import sync

REPO = "koda24-cell/kotama-no-bouken"
URL = "https://github.com/" + REPO + "/pull/999"

class Fake:
    def __init__(self, public=False):
        self.public = public
        self.items = []
        self.writes = []
        self.truncate = False
    def __call__(self, *args):
        if args[:2] == ("pr", "list"):
            row = {"number": 999, "url": URL, "title": "draft",
                   "updatedAt": "2026-12-11", "isDraft": True,
                   "statusCheckRollup": [{"conclusion": "SUCCESS"}]}
            return [row] * sync.LIMIT if self.truncate else [row]
        if args[:2] in (("issue", "list"), ("run", "list")):
            return []
        if args[:2] == ("project", "view"):
            return {"public": self.public, "closed": False, "owner": {"login": sync.OWNER}, "number": 7}
        if args[:2] == ("project", "item-list"):
            return {"items": self.items, "totalCount": len(self.items)}
        if args[:2] == ("project", "item-add"):
            url = args[args.index("--url") + 1]
            self.items.append({"content": {"url": url, "type": "PullRequest"}})
            self.writes.append(url)
            return {}
        raise AssertionError(args)

class Tests(unittest.TestCase):
    def invoke(self, fake, *args):
        with contextlib.redirect_stdout(io.StringIO()):
            return sync.main(["--repo", REPO, "--project", "7", *args], fake)
    def test_ci(self):
        self.assertEqual(sync.ci_state([]), "not_checked")
        self.assertEqual(sync.ci_state([{"conclusion": "SKIPPED"}]), "not_checked")
        self.assertEqual(sync.ci_state([{"status": "IN_PROGRESS"}]), "pending")
        self.assertEqual(sync.ci_state([{"conclusion": "FAILURE"}]), "failed")
        self.assertEqual(sync.ci_state([{"conclusion": "SUCCESS"}]), "reported_success")
    def test_draft_not_approved(self):
        item = sync.inventory([REPO, REPO], Fake())["items"][0]
        self.assertEqual(item["state"], "draft")
        self.assertEqual(item["review"], "not_checked")
    def test_dry_run(self):
        fake = Fake()
        self.invoke(fake)
        self.assertEqual(fake.writes, [])
    def test_apply_twice(self):
        fake = Fake()
        self.invoke(fake, "--apply")
        self.invoke(fake, "--apply")
        self.assertEqual(fake.writes, [URL])
    def test_public_block(self):
        fake = Fake(public=True)
        with self.assertRaises(RuntimeError):
            self.invoke(fake, "--apply")
        self.assertEqual(fake.writes, [])
    def test_truncated_block(self):
        fake = Fake()
        fake.truncate = True
        with self.assertRaises(RuntimeError):
            self.invoke(fake, "--apply")
        self.assertEqual(fake.writes, [])
    def test_unknown_item_block(self):
        fake = Fake()
        fake.items = [{"content": None}]
        with self.assertRaises(RuntimeError):
            self.invoke(fake, "--apply")
        self.assertEqual(fake.writes, [])
    def test_large_inventory(self):
        fake = Fake()
        def run(*args):
            if args[:2] == ("pr", "list"):
                self.assertEqual(args[args.index("--limit") + 1], "1000")
                row = fake(*args)[0]
                return [dict(row, number=n, url=f"https://github.com/{REPO}/pull/{n}")
                        for n in range(1, 426)]
            return fake(*args)
        self.assertEqual(len(sync.inventory([REPO], run)["items"]), 425)
        self.assertEqual(fake.writes, [])
    def test_capacity_preflight(self):
        fake = Fake()
        fake.items = [{"content": {"type": "DraftIssue"}}] * (sync.PROJECT_LIMIT - 1)
        with self.assertRaises(RuntimeError):
            self.invoke(fake, "--apply")
        self.assertEqual(fake.writes, [])
    def test_wrong_repo(self):
        with self.assertRaises(ValueError):
            sync.inventory(["other/repo"], Fake())

if __name__ == "__main__":
    unittest.main()
