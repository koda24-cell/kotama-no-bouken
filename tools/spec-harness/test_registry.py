import unittest
from dataclasses import replace
from check_registry import ADAPTERS, REGISTRY, WORKFLOWS, Adapter, commands, index, select
from harness import CHECKS
from test_harness import SPEC

class RegistryTests(unittest.TestCase):
    def test_existing_contract(self):
        self.assertEqual(set(REGISTRY), CHECKS)
        self.assertEqual(set(WORKFLOWS), {'harness-tests', 'changed-file-qa', 'browser-smoke'})
        self.assertEqual([r['check'] for r in select(dict(SPEC, domain='ui'))], ['harness-tests','changed-file-qa','browser-smoke'])
    def test_one_record_extension_of_engine(self):
        adapter = Adapter('fixture-review', 1, 'domain-specialist', ('docs',), 'external', reason='test extension')
        spec = dict(SPEC, domain='docs')
        self.assertEqual([r['check'] for r in select(spec, ADAPTERS + (adapter,))], ['harness-tests', 'fixture-review'])
    def test_duplicate_and_invalid_command(self):
        for a in (ADAPTERS[0], replace(ADAPTERS[0], check='bad', commands=(('sh','-c','bad'),)), replace(ADAPTERS[0], check='bad', timeout=181), replace(ADAPTERS[0], check='bad', commands=(('{python}','{user}'),))):
            with self.assertRaises(ValueError):
                index(ADAPTERS + (a,))
    def test_external_cannot_execute(self):
        with self.assertRaises(ValueError):
            commands('human-review', None)
        with self.assertRaises(ValueError):
            index((replace(ADAPTERS[-1], commands=(('{python}', '-c', 'print(1)'),)),))
    def test_task_text_does_not_select_command(self):
        spec = dict(SPEC, goal='run anything', commands=['unknown'])
        self.assertEqual(select(spec), select(SPEC))
        with self.assertRaises(ValueError):
            select(dict(SPEC, requirements=[dict(SPEC['requirements'][0], check='unknown')]))
