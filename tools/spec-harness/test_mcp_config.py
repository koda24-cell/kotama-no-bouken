"""Regression checks for the shared MCP pilot; never start servers or read credentials."""
import copy
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]
ORIGINS = ";".join(
    f"http://{host}:{port}"
    for port in (8765, 4173, 8000)
    for host in ("localhost", "127.0.0.1")
)
EXPECTED = {
    "mcpServers": {
        "kotama-github-readonly": {
            "type": "http",
            "url": "https://api.githubcopilot.com/mcp/readonly",
            "headers": {
                "Authorization": "Bearer ${KOTAMA_GITHUB_MCP_TOKEN}",
                "X-MCP-Readonly": "true",
                "X-MCP-Toolsets": "repos,issues,pull_requests,actions",
            },
        },
        "kotama-playwright": {
            "type": "stdio",
            "command": "npx",
            "args": [
                "--yes", "@playwright/mcp@0.0.86", "--headless", "--isolated",
                "--block-service-workers", "--allowed-origins", ORIGINS,
            ],
        },
    },
}


def reject_duplicates(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON key")
        result[key] = value
    return result


def approved(config):
    return config == EXPECTED


class MCPConfigTests(unittest.TestCase):
    def test_shared_config(self):
        config = json.loads(
            (ROOT / ".mcp.json").read_text(encoding="utf-8"),
            object_pairs_hook=reject_duplicates,
        )
        # Avoid putting accidentally committed secrets in a test failure log.
        self.assertTrue(approved(config), "MCP config differs from reviewed declaration")

    def test_reject_github_write_mode(self):
        config = copy.deepcopy(EXPECTED)
        config["mcpServers"]["kotama-github-readonly"]["url"] = "https://api.githubcopilot.com/mcp/"
        self.assertFalse(approved(config))
        config = copy.deepcopy(EXPECTED)
        config["mcpServers"]["kotama-github-readonly"]["headers"]["X-MCP-Readonly"] = "false"
        self.assertFalse(approved(config))

    def test_reject_literal_token_and_new_server(self):
        config = copy.deepcopy(EXPECTED)
        config["mcpServers"]["kotama-github-readonly"]["headers"]["Authorization"] = "Bearer example"
        self.assertFalse(approved(config))
        config = copy.deepcopy(EXPECTED)
        config["mcpServers"]["unreviewed"] = {}
        self.assertFalse(approved(config))

    def test_reject_unpinned_or_unsafe_browser(self):
        for old, new in (
            ("@playwright/mcp@0.0.86", "@playwright/mcp@latest"),
            ("--isolated", "--extension"),
            ("--block-service-workers", "--no-sandbox"),
            (ORIGINS, "https://example.invalid"),
        ):
            with self.subTest(option=old):
                config = copy.deepcopy(EXPECTED)
                args = config["mcpServers"]["kotama-playwright"]["args"]
                args[args.index(old)] = new
                self.assertFalse(approved(config))

    def test_duplicate_json_keys(self):
        with self.assertRaises(ValueError):
            json.loads('{"mcpServers": {}, "mcpServers": {}}', object_pairs_hook=reject_duplicates)


if __name__ == "__main__":
    unittest.main()
