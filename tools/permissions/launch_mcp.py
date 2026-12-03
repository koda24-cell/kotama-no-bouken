"""Trusted local MCP launcher: fixed packages, explicit policy, no direct fallback."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
INSTALL = Path.home() / ".local/share/kotama-mcp"
VERSIONS = {"@anthropic-ai/sandbox-runtime": "0.0.83", "@playwright/mcp": "0.0.86"}

def package_cli(name, bin_name):
    base = INSTALL / "node_modules" / name
    data = json.loads((base / "package.json").read_text(encoding="utf-8"))
    if data["name"] != name or data["version"] != VERSIONS[name]:
        raise ValueError("wrong installed package/version")
    entry = data["bin"]
    rel = entry if isinstance(entry, str) else entry[bin_name]
    path = (base / rel).resolve()
    if not path.is_relative_to(base.resolve()) or not path.is_file():
        raise ValueError("invalid installed CLI")
    return str(path)

def clean_env(home):
    # No inherited tokens, proxy settings, NODE_OPTIONS, or arbitrary variables.
    env = {"HOME": str(home), "PATH": os.defpath, "LANG": "C.UTF-8",
           "PLAYWRIGHT_BROWSERS_PATH": str(INSTALL / "browsers")}
    return env

def load_policy():
    p = json.loads((ROOT / "tools/permissions/srt_mcp.json").read_text(encoding="utf-8"))
    n, f = p["network"], p["filesystem"]
    if n["allowedDomains"] or n["allowAllUnixSockets"] or n["allowUnixSockets"] or n["allowLocalBinding"] or f["allowWrite"] or f["allowRead"]:
        raise ValueError("unexpected MCP policy")
    if any(p[k] for k in ("enableWeakerNestedSandbox", "allowNestedUserNamespaces", "enableWeakerNetworkIsolation")):
        raise ValueError("weakened policy")
    return p

def run_srt(args, policy, workdir, env):
    if sys.platform not in ("linux", "darwin"):
        raise RuntimeError("use Linux/macOS/WSL2")
    node = shutil.which("node")
    if not node or not Path(node).is_absolute():
        raise RuntimeError("trusted Node installation required")
    cli = package_cli("@anthropic-ai/sandbox-runtime", "srt")
    with tempfile.TemporaryDirectory(prefix="kotama-srt-policy-") as td:
        config = Path(td) / "policy.json"
        config.write_text(json.dumps(policy), encoding="utf-8")
        # No shell and no fallback. SRT owns the process boundary.
        return subprocess.call([node, cli, "--settings", str(config), "--", *args],
                               cwd=workdir, env=env)

BROWSER_ARGS = ("--headless", "--isolated", "--browser", "chromium",\n                "--block-service-workers", "--allowed-origins",\n                "http://localhost:8765;http://127.0.0.1:8765;http://localhost:4173;http://127.0.0.1:4173;http://localhost:8000;http://127.0.0.1:8000")

def main():
    try:
        if len(sys.argv) != 1:
            raise ValueError("no custom command accepted")
        cli = package_cli("@playwright/mcp", "playwright-mcp")
        node = shutil.which("node")
        if not node:
            raise RuntimeError("Node required")
        p = load_policy()
        with tempfile.TemporaryDirectory(prefix="kotama-mcp-") as td:
            # Only private scratch is writable; repo remains read-only.
            scratch = Path(td)
            p["filesystem"]["allowWrite"] = [str(scratch)]
            env = clean_env(Path.home())
            env["TMPDIR"] = str(scratch)
            return run_srt([node, cli, *BROWSER_ARGS], p, ROOT, env)
    except (OSError, ValueError, KeyError, TypeError, RuntimeError):
        print("Kotama MCP blocked: trusted fixed dependencies/policy or sandbox unavailable", file=sys.stderr)
        return 1

if __name__ == "__main__":
    sys.exit(main())
