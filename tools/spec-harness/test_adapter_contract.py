import json
import sys
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path
from unittest.mock import patch
from check_registry import ADAPTERS, Adapter, commands, index, required_tools
from execution_policy import environment_snapshot
from runner import execute_adapter

class AdapterContractTests(unittest.TestCase):
    def fixture(self, status):
        # Only test code defines this executable. Task specs cannot define adapters.
        return Adapter('fixture-check', 1, 'verification', ('docs',), 'local',
                       (('{python}', '-B', 'fixture.py', '--report', '{report}'),), result='file-status-json')

    def test_registered_result_and_dependencies(self):
        adapter = next(a for a in ADAPTERS if a.check == 'changed-file-qa')
        self.assertEqual(adapter.result, 'file-status-json')
        self.assertEqual(required_tools(['changed-file-qa','harness-tests']), ['node','pillow'])
        self.assertEqual(commands('changed-file-qa','a'*40)[-1][-2:], ['--base','a'*40])

    def test_invalid_contracts(self):
        for item in (replace(self.fixture('passed'), dependencies=('unknown',)),
                     replace(self.fixture('passed'), result='exit-code'),
                     replace(self.fixture('passed'), commands=(('{python}', '-B'),)),
                     replace(self.fixture('passed'), result='unknown'),
                     replace(self.fixture('passed'), commands=(('{python}', '{arbitrary}', '--report','{report}'),))):
            with self.assertRaises(ValueError):
                index((item,))

    def test_new_adapter_real_child_result(self):
        with tempfile.TemporaryDirectory() as tmp:
            for status in ('passed','not_checked','failed'):
                adapter = self.fixture(status)
                # The JSON braces in fixture code are deliberately avoided by using a fixed script file below.
                script = Path(tmp)/'fixture.py'
                script.write_text('import json,sys\nfrom pathlib import Path\nPath(sys.argv[-1]).write_text(json.dumps({"files":[{"status":'+repr(status)+'}]}))')
                adapter = replace(adapter, commands=(('{python}',str(script),'--report','{report}'),))
                reg = index(ADAPTERS + (adapter,))
                output = Path(tmp)/'report.json'
                self.assertEqual(execute_adapter(adapter.check,None,output,registry=reg), status)
                output.unlink()
                with self.assertRaises(ValueError):
                    execute_adapter(adapter.check,None,None,registry=reg)

    def test_new_adapter_dependency_probe_without_engine_change(self):
        adapter = Adapter('fixture-node',1,'verification',('docs',),'local',(('{python}','-B'),),dependencies=('node',))
        reg = index(ADAPTERS + (adapter,))
        with patch('execution_policy.bounded', return_value='fixture-version') as call:
            env = environment_snapshot([adapter.check],registry=reg)
        self.assertEqual(env['node'],'fixture-version')
        self.assertTrue(any(c.args[0]==['node','--version'] for c in call.call_args_list))

    def test_malformed_report_not_passed(self):
        from runner import qa_status
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/'report.json'
            for data in ({'files':'bad'}, {'files':[{'status':'approved'}]}, {'files':[None]}):
                path.write_text(json.dumps(data))
                with self.assertRaises(ValueError):
                    qa_status(path)
