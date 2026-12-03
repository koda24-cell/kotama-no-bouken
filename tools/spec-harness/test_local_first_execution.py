"""Bounded tests for the local-only browser capability report; mock != real browser."""
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


@unittest.skipUnless(shutil.which("node"), "Node unavailable")
class LocalFirstExecutionTests(unittest.TestCase):
    def test_syntax(self):
        subprocess.run(["node", "--check", "tools/qa/browser-runtime-probe.mjs"],
                       cwd=ROOT, check=True, timeout=10)

    def test_report_and_cleanup(self):
        source = """
import assert from 'node:assert/strict';
import {probe, successful} from './tools/qa/browser-runtime-probe.mjs';
let closed = 0;
const good = {launch: async () => ({
  newPage: async () => ({route: async () => {}, setContent: async () => {},
    screenshot: async () => Buffer.from([137,80,78,71,13,10,26,10]),
    evaluate: async () => 'passed'}),
  close: async () => {closed++;}
})};
const pass = await probe(good);
assert.equal(successful(pass), true);
assert.equal(pass.game_qa, 'not_checked');
assert.equal(closed, 1);
const bad = await probe({launch: async () => {throw Error('missing')}});
assert.equal(successful(bad), false);
assert.equal(bad.chromium, 'blocked');
const interrupted = await probe({launch: async () => ({
  newPage: async () => {throw Error('failed')}, close: async () => {closed++;}
})});
assert.equal(successful(interrupted), false);
assert.equal(closed, 2);
assert.equal(successful({...pass, webgl2:'blocked'}), false);
assert.equal(successful({...pass, screenshot:'failed'}), false);
assert.equal(successful({...pass, cleanup:'failed'}), false);
"""
        subprocess.run(["node", "--input-type=module", "-e", source],
                       cwd=ROOT, check=True, timeout=10)


if __name__ == "__main__":
    unittest.main()
