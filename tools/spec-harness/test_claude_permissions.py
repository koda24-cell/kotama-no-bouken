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
        # Sandbox is used wherever the platform supports it; strict per-device mode
        # (failIfUnavailable: true) lives in each user's untracked settings.local.json.
        self.assertTrue(s["enabled"])
        self.assertIs(s["failIfUnavailable"], False)
        self.assertFalse(s["allowUnsandboxedCommands"] or s["autoAllowBashIfSandboxed"])
        self.assertEqual(s["excludedCommands"], [])
        self.assertIn("./**/.env", s["filesystem"]["denyRead"])
        self.assertIn("./tools/permissions", s["filesystem"]["denyWrite"])
        self.assertIn({"name": "GEMINI_API_KEY", "mode": "deny"}, s["credentials"]["envVars"])
        self.assertFalse(CONFIG["enableAllProjectMcpServers"])

    def test_integrated_hooks(self):
        hooks = CONFIG["hooks"]
        self.assertEqual(set(hooks), {"PreToolUse", "PostToolUse"})
        self.assertEqual(hooks["PreToolUse"], [{"matcher": "WebFetch", "hooks": [
            {"type": "command", "command": 'python3 -B "${CLAUDE_PROJECT_DIR}/tools/permissions/web_gate.py"', "timeout": 10}]}])
        self.assertEqual(hooks["PostToolUse"], [{"matcher": "Edit|Write", "hooks": [
            {"type": "command", "command": 'node "${CLAUDE_PROJECT_DIR}/tools/hooks/post-edit.cjs"', "timeout": 20}]}])
        for path in ("tools/hooks", "tools/spec-harness/test_post_edit_hook.py",
                     "tools/spec-harness/test_mcp_config.py", "docs/specs/claude-post-edit-hook",
                     "docs/agent-guides/claude-hooks.md", "docs/agent-guides/mcp.md"):
            rule = "Edit(/" + path + ("/**" if path in ("tools/hooks", "docs/specs/claude-post-edit-hook") else "") + ")"
            self.assertIn(rule, CONFIG["permissions"]["ask"])
            self.assertIn("./" + path, CONFIG["sandbox"]["filesystem"]["denyWrite"])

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


    def test_mcp_srt_contract(self):
        mcp = json.loads((ROOT / ".mcp.json").read_text(encoding="utf-8"))["mcpServers"]
        self.assertEqual(mcp["kotama-playwright"]["command"], "python3")
        self.assertEqual(mcp["kotama-playwright"]["args"], ["-B", "tools/permissions/launch_mcp.py"])
        self.assertEqual(mcp["kotama-github-readonly"]["headers"]["X-MCP-Readonly"], "true")
        self.assertEqual(mcp["kotama-github-readonly"]["url"], "https://api.githubcopilot.com/mcp/readonly")
        self.assertIn("mcp__kotama-playwright", CONFIG["permissions"]["ask"])
        path = ROOT / "tools/permissions/launch_mcp.py"
        spec = importlib.util.spec_from_file_location("kotama_mcp_launcher", path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        policy = mod.load_policy()
        self.assertEqual(policy["network"]["allowedDomains"], [])
        self.assertEqual(policy["filesystem"]["allowWrite"], [])
        self.assertEqual(policy["credentials"], CONFIG["sandbox"]["credentials"])
        self.assertIn({"path": "~/.ssh", "mode": "deny"}, policy["credentials"]["files"])
        self.assertEqual(mod.VERSIONS["@anthropic-ai/sandbox-runtime"], "0.0.83")
        from unittest.mock import patch
        import os
        with patch.dict(os.environ, {"GITHUB_TOKEN": "dummy", "UNLISTED_SECRET": "dummy", "NODE_OPTIONS": "dummy"}):
            env = mod.clean_env(Path.home())
        self.assertFalse({"GITHUB_TOKEN", "UNLISTED_SECRET", "NODE_OPTIONS"} & set(env))
        with patch.object(mod, "package_cli", side_effect=ValueError("missing")), patch.object(mod, "run_srt") as runner, patch.object(sys, "argv", ["launch_mcp.py"]):
            self.assertEqual(mod.main(), 1)
            runner.assert_not_called()

if __name__ == "__main__":
    unittest.main()
