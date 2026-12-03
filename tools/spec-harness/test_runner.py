import unittest
from runner import commands, plan
from test_harness import SPEC

class RunnerTests(unittest.TestCase):
    def test_ui_routes(self):
        spec = dict(SPEC, domain='ui')
        self.assertEqual([r['check'] for r in plan(spec)], ['harness-tests', 'changed-file-qa', 'browser-smoke'])
    def test_art_routes(self):
        for domain in ('3d', 'illustration', 'animation', 'audio'):
            items = plan(dict(SPEC, domain=domain))
            self.assertEqual([r['check'] for r in items], ['harness-tests', 'domain-qa', 'human-review'])
            self.assertEqual([r['mode'] for r in items], ['local', 'external', 'external'])
    def test_no_duplicate_checks(self):
        self.assertEqual(len(plan(SPEC)), 1)
    def test_commands_fixed(self):
        with self.assertRaises(ValueError):
            commands('human-review', None)
        with self.assertRaises(ValueError):
            commands('changed-file-qa', '--evil')
        self.assertEqual(commands('changed-file-qa', 'a' * 40)[1][-2:], ['--base', 'a' * 40])

if __name__ == '__main__':
    unittest.main()
