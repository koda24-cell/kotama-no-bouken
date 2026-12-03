"""Check repository-owned Claude definitions; not a runtime permission test."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
AGENTS = {
    "test-runner": ("Bash, Read, Grep", "haiku", 12),
    "test-to-code": ("Read, Grep, Glob", "sonnet", 12),
    "log-investigator": ("Read, Grep, Glob", "sonnet", 10),
    "code-reviewer": ("Read, Grep, Glob", "sonnet", 12),
    "asset-validator": ("Bash, Read, Grep", "haiku", 12),
    "browser-tester": ("Bash, Read, Grep", "sonnet", 12),
    "research-agent": ("Read, Grep, Glob, WebSearch, WebFetch", "sonnet", 12),
    "context-manager": ("Read, Grep, Glob", "haiku", 8),
    "spec-validator": ("Bash, Read, Grep", "sonnet", 12),
    "testspec-writer": ("Read, Grep, Glob", "sonnet", 12),
}
SKILLS = ("kotama-skill-plan", "kotama-skill-run", "test-loop")

def parse(path):
    content = path.read_text(encoding="utf-8")
    if not content.startswith("---\n"):
        raise ValueError("missing frontmatter")
    header, sep, body = content[4:].partition("\n---\n")
    if not sep or not body.strip():
        raise ValueError("missing body")
    fields = {}
    for line in header.splitlines():
        match = re.fullmatch(r"([A-Za-z][A-Za-z-]*): ([^\n]+)", line)
        if not match or match[1] in fields:
            raise ValueError("invalid or repeated metadata")
        fields[match[1]] = match[2]
    return fields, body

class AgentDefinitionTests(unittest.TestCase):
    def test_agent_contract(self):
        directory = ROOT / ".claude" / "agents"
        for name, (tools, model, turns) in AGENTS.items():
            with self.subTest(agent=name):
                fields, body = parse(directory / (name + ".md"))
                self.assertEqual(set(fields), {"name","description","tools","model","permissionMode","maxTurns"})
                self.assertEqual(fields["name"], name)
                self.assertTrue(0 < len(fields["description"]) <= 160)
                self.assertEqual(fields["tools"], tools)
                self.assertEqual(fields["model"], model)
                self.assertEqual(fields["permissionMode"], "default")
                self.assertEqual(fields["maxTurns"], str(turns))
                self.assertNotIn("Agent", fields["tools"].split(", "))
                self.assertTrue(body.strip())
    def test_manual_skill_contract(self):
        for name in SKILLS:
            with self.subTest(skill=name):
                fields, _ = parse(ROOT / ".claude" / "skills" / name / "SKILL.md")
                self.assertEqual(set(fields), {"name","description","disable-model-invocation"})
                self.assertEqual(fields["name"], name)
                self.assertEqual(fields["disable-model-invocation"], "true")
                self.assertTrue(0 < len(fields["description"]) <= 160)
    def test_catalog_includes_roles(self):
        catalog = (ROOT / "docs" / "agent-guides" / "subagent-catalog.md").read_text(encoding="utf-8")
        for name in AGENTS:
            self.assertIn("| " + name + " |", catalog)

if __name__ == "__main__":
    unittest.main()
