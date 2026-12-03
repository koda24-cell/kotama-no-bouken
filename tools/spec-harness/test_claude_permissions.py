"""Static permission contract and harmless URL fixtures; no real secrets."""
import importlib.util
import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONFIG = json.loads((ROOT / ".claude/settings.json").read_text(encoding="utf-8"))
GATE = ROOT / "tools/permissions/web_gate.py"
SPEC = importlib.util.spec_from_file_location("kotama_web_gate", GATE)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)

class PermissionContract(unittest.TestCase):
    def test_permissions(self):
        p = CONFIG["permissions"]
        self.assertEqual(p["defaultMode"], "acceptEdits")
        self.assertEqual(p["disableBypassPermissionsMode"], "disable")
        self.assertEqual(p["disableAutoMode"], "disable")
        rules = p["allow"] + p["ask"] + p["deny"]
        self.assertEqual(len(rules), len(set(rules)))
        for r in ("Read(//**/.env)", "Read(//**/secrets/**)", "Edit(//**/.env.*)", "Bash(git push *--force*)", "Bash(git clean *)"):
            self.assertIn(r, p["deny"])
        for r in ("Edit(/.claude/**)", "Edit(/.github/workflows/**)", "Bash(git push *)"):
            self.assertIn(r, p["ask"])
        self.assertIn("Bash(git status)", p["allow"])
        self.assertFalse(any(r in ("Bash", "Bash(*)", "Edit", "WebFetch", "mcp__*") for r in p["allow"]))
        self.assertFalse(any(r.startswith("mcp__") and "*" in r for r in p["allow"]))

    def test_sandbox(self):
        s = CONFIG["sandbox"]
        self.assertTrue(s["enabled"] and s["failIfUnavailable"])
        self.assertFalse(s["allowUnsandboxedCommands"] or s["autoAllowBashIfSandboxed"])
        self.assertEqual(s["excludedCommands"], [])
        self.assertIn("./**/.env", s["filesystem"]["denyRead"])
        self.assertIn("./tools/permissions", s["filesystem"]["denyWrite"])
        self.assertIn({"name": "GEMINI_API_KEY", "mode": "deny"}, s["credentials"]["envVars"])
        self.assertFalse(CONFIG["enableAllProjectMcpServers"])

    def test_destinations(self):
        for url, expected in [("https://github.com/a", "allow"), ("https://GITHUB.COM/", "allow"),
            ("https://github.com.example.org/", "ask"), ("https://example.org/", "ask"),
            ("https://github.com@evil.example/", "deny"), ("http://github.com", "deny"),
            ("file:///etc/passwd", "deny"), ("https://github.com:8443/", "deny"),
            ("https://github.com:bad/", "deny")]:
            with self.subTest(url=url):
                self.assertEqual(MODULE.decision({"tool_name": "WebFetch", "tool_input": {"url": url}}, CONFIG), expected)

    def test_protocol(self):
        def run(payload):
            return subprocess.run([sys.executable, "-B", str(GATE)], input=payload, text=True, capture_output=True, check=True).stdout
        self.assertEqual(run('{"tool_name":"WebFetch","tool_input":{"url":"https://github.com/"}}'), "")
        out = run('{"tool_name":"WebFetch","tool_input":{"url":"https://example.org/"}}')
        self.assertEqual(json.loads(out)["hookSpecificOutput"]["permissionDecision"], "ask")
        self.assertNotIn("example.org", out)
        self.assertEqual(json.loads(run("not-json"))["hookSpecificOutput"]["permissionDecision"], "deny")

if __name__ == "__main__":
    unittest.main()
