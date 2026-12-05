"""Run synthetic fixture checks without AI credentials or services."""
import argparse
import contextlib
import http.server
import json
import os
from pathlib import Path
import queue
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time

ROOT = Path(__file__).resolve().parents[2]
INSTALL = Path.home() / ".local/share/kotama-mcp"
PAGE = b"""<!doctype html><title>Kotama MCP fixture</title>
<button onclick="document.querySelector('p').textContent='Fixture complete'">Change state</button>
<p>Fixture ready</p>"""


class Blocked(Exception):
    pass


def require(condition, description):
    if not condition:
        raise RuntimeError(description)


def command(args, cwd=ROOT, timeout=30, **kwargs):
    return subprocess.run(args, cwd=cwd, timeout=timeout, text=True,
                          capture_output=True, **kwargs)


def checked(result):
    require(result.returncode == 0,
            f"exit={result.returncode} {(result.stderr or result.stdout)[-900:]}")
    return result.stdout.strip()


def hook_test():
    require(checked(command(["node", "--version"])).startswith("v22."), "Node 22 required")
    require(json.loads((ROOT / "tools/hooks/node_modules/typescript/package.json")
                       .read_text())["version"] == "5.8.3", "TypeScript 5.8.3 required")
    output = checked(command(["node", "tools/hooks/test-post-edit.cjs", "--parser"]))
    require("PASS total=10" in output, "fixed parser cases did not run")
    with tempfile.TemporaryDirectory(prefix="kotama-hook-ci-") as directory:
        fixture = Path(directory)
        hooks = fixture / "tools/hooks"
        hooks.mkdir(parents=True)
        script = hooks / "post-edit.cjs"
        shutil.copy2(ROOT / "tools/hooks/post-edit.cjs", script)
        (hooks / "node_modules").symlink_to(ROOT / "tools/hooks/node_modules")
        source = 'console.log("debug"); // @debug\nconsole.log("production");\n'
        target = fixture / "fixture.js"
        protected = fixture / "protected.js"
        protected.write_text(source)
        link = fixture / "link.js"
        link.symlink_to(protected)
        for tool in ("Edit", "Write"):
            target.write_text(source)
            event = {"hook_event_name": "PostToolUse", "tool_name": tool,
                     "tool_input": {"file_path": str(target)}}
            checked(command(["node", str(script)], input=json.dumps(event), timeout=20))
            require(target.read_text() == ';\nconsole.log("production");\n',
                    f"{tool} stdin cleanup did not preserve ordinary log")
            checked(command(["node", "--check", str(target)]))
        event["tool_input"]["file_path"] = str(link)
        for value in ("{", json.dumps(event)):
            result = command(["node", str(script)], input=value, timeout=20)
            require(result.returncode == 2, "malformed stdin or symlink was not rejected")
        require(link.is_symlink() and protected.read_text() == source, "symlink target changed")
    return "10 existing cases and Edit/Write stdin, malformed JSON and symlink fixtures"


def candidate_contract(candidate):
    for test in ("test_claude_permissions.py", "test_mcp_config.py"):
        checked(command([sys.executable, "-B", f"tools/spec-harness/{test}"], cwd=candidate))
    return "fixed #947 permission/MCP configuration and independent WebFetch gate fixtures"


def srt_test(candidate):
    for binary in ("bwrap", "socat", "rg"):
        if not shutil.which(binary, path=os.defpath):
            raise Blocked(f"{binary} unavailable on the launcher PATH")
    require(os.geteuid() != 0, "SRT verification requires non-root")
    result = command([sys.executable, "-B", "tools/permissions/probe_srt.py"], cwd=candidate)
    if result.returncode == 2 or (result.returncode and re.search(
            r"bwrap:.*(Operation not permitted|Permission denied)", result.stderr)):
        raise Blocked(result.stderr.strip()[-900:] or "SRT prerequisites unavailable")
    return checked(result)


def docker_test():
    lab = ROOT / ".devcontainer/test-lab"
    config = json.loads((lab / "devcontainer.json").read_text())
    flags = config["runArgs"]
    require(flags == ["--network=none", "--cap-drop=ALL", "--security-opt=no-new-privileges"],
            "test lab isolation settings changed")
    if not shutil.which("docker") or command(["docker", "info"]).returncode:
        raise Blocked("Docker daemon unavailable to the runner")
    with tempfile.TemporaryDirectory(prefix="kotama-docker-ci-") as directory:
        fixture = Path(directory)
        fixture.chmod(0o755)
        (fixture / "fixture.txt").write_text("synthetic")
        name = fixture.name
        try:
            checked(command(["docker", "build", "--tag", name, str(lab)], timeout=180))
            code = """
import errno, os, pathlib, socket
assert os.getuid() == 10001
assert pathlib.Path('fixture.txt').read_text() == 'synthetic'
try:
    pathlib.Path('/workspace/blocked').touch()
except OSError as exc:
    assert exc.errno == errno.EROFS
else:
    raise AssertionError('workspace writable')
pathlib.Path('/tmp/writable').touch()
assert {name for _, name in socket.if_nameindex()} == {'lo'}
status = pathlib.Path('/proc/self/status').read_text().splitlines()
assert 'NoNewPrivs:\\t1' in status
assert 'CapEff:\\t0000000000000000' in status
"""
            checked(command(["docker", "run", "--rm", "--name", name, *flags, "--mount",
                             f"type=bind,source={fixture},target=/workspace,readonly",
                             name, "python", "-c", code], timeout=40))
        finally:
            command(["docker", "rm", "-f", name], timeout=20)
            if command(["docker", "image", "inspect", name], timeout=20).returncode == 0:
                checked(command(["docker", "image", "rm", name], timeout=20))
        require(not (fixture / "blocked").exists(), "fixture workspace changed")
    return "non-root lab, read-only mount, writable tmp, loopback only, no capabilities"


@contextlib.contextmanager
def fixture_server(port):
    requests = []

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            requests.append(self.path)
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(PAGE)))
            self.end_headers()
            self.wfile.write(PAGE)

        def log_message(self, *_):
            pass

    with http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield server.server_port, requests
        finally:
            server.shutdown()
            thread.join(timeout=3)


class Client:
    def __init__(self, process):
        self.process = process
        self.id = 0
        self.lines = queue.Queue()
        threading.Thread(target=self.read, daemon=True).start()

    def read(self):
        for line in self.process.stdout:
            self.lines.put(line)
        self.lines.put(None)

    def send(self, method, params=None, request=True):
        msg = {"jsonrpc": "2.0", "method": method}
        if params is not None:
            msg["params"] = params
        if request:
            self.id += 1
            msg["id"] = self.id
        self.process.stdin.write(json.dumps(msg) + "\n")
        self.process.stdin.flush()
        if not request:
            return None
        deadline = time.monotonic() + 25
        while time.monotonic() < deadline:
            try:
                line = self.lines.get(timeout=max(0, deadline - time.monotonic()))
            except queue.Empty:
                break
            require(line is not None, f"MCP stream closed during {method}")
            reply = json.loads(line)
            if reply.get("id") == self.id:
                require("result" in reply, f"{method}: {reply.get('error')}")
                return reply["result"]
        raise RuntimeError(f"MCP request timed out: {method}")

    def tool(self, name, **arguments):
        return self.send("tools/call", {"name": name, "arguments": arguments})


@contextlib.contextmanager
def mcp_session(args, cwd, env):
    with tempfile.TemporaryFile(mode="w+t") as errors, subprocess.Popen(
        args, cwd=cwd, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
        stderr=errors, text=True, start_new_session=True
    ) as process:
        try:
            client = Client(process)
            result = client.send("initialize", {
                "protocolVersion": "2024-11-05", "capabilities": {},
                "clientInfo": {"name": "kotama-ci", "version": "1"}
            })
            require(result["serverInfo"]["name"] == "Playwright" and result["protocolVersion"],
                    "unexpected MCP initialize response")
            client.server_version = result["serverInfo"]["version"]
            client.send("notifications/initialized", request=False)
            tools = {tool["name"] for tool in client.send("tools/list")["tools"]}
            require({"browser_navigate", "browser_click", "browser_snapshot",
                     "browser_take_screenshot", "browser_close"} <= tools, "missing browser tools")
            yield client
        except Exception:
            errors.seek(0)
            print(errors.read()[-1500:], file=sys.stderr)
            raise
        finally:
            try:
                process.stdin.close()
                process.wait(timeout=10)
            finally:
                try:
                    os.killpg(process.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                else:
                    raise RuntimeError("MCP process group required forced cleanup")
            require(process.returncode == 0, f"MCP exit={process.returncode}")


def tool_text(result):
    return "\n".join(item["text"] for item in result.get("content", []) if item["type"] == "text")


def browser_test(report, candidate=None):
    root = candidate or ROOT
    entry = json.loads((root / ".mcp.json").read_text())["mcpServers"]["kotama-playwright"]
    with tempfile.TemporaryDirectory(prefix="kotama-mcp-ci-") as directory:
        scratch = Path(directory)
        env = {"PATH": os.environ["PATH"], "HOME": str(Path.home()), "LANG": "C.UTF-8",
               "PLAYWRIGHT_BROWSERS_PATH": str(INSTALL / "browsers")}
        if candidate:
            args = [entry["command"], *entry["args"]]
            cwd = root
        else:
            config = entry["args"]
            require(config[:2] == ["--yes", "@playwright/mcp@0.0.86"], "MCP package changed")
            package = INSTALL / "node_modules/@playwright/mcp"
            require(json.loads((package / "package.json").read_text())["version"] == "0.0.86",
                    "unexpected installed Playwright MCP package version")
            args = ["node", str(package / "cli.js"),
                    *config[2:], "--sandbox", "--output-dir", str(scratch)]
            cwd = scratch
        with fixture_server(8765) as (allowed_port, hits), fixture_server(0) as (denied_port, denied):
            with mcp_session(args, cwd, env) as client:
                result = client.tool("browser_navigate", url=f"http://127.0.0.1:{allowed_port}/")
                page = tool_text(result)
                if candidate:
                    if result.get("isError") and not hits and re.search(
                            r"net::ERR_(CONNECTION_REFUSED|ADDRESS_UNREACHABLE|NETWORK_UNREACHABLE)", page):
                        require(not client.tool("browser_close").get("isError"), "browser close failed")
                        raise Blocked("initialize/list passed; host loopback unreachable under SRT")
                    require(not result.get("isError") and hits, f"candidate navigation: {page[:650]}")
                    client.tool("browser_close")
                    return "initialization, tools/list and local navigation passed"
                require(not result.get("isError") and "Kotama MCP fixture" in page and hits,
                        f"standalone fixture navigation: {page[:750]}")
                before = client.tool("browser_snapshot", filename="before.yml")
                require(not before.get("isError"), f"initial snapshot: {tool_text(before)[:600]}")
                page = (scratch / "before.yml").read_text()
                require("Fixture ready" in page, "initial state missing")
                button = re.search(r'button "Change state" \[ref=([^\]]+)\]', page)
                require(button, "fixture button unavailable")
                click = client.tool("browser_click", target=button[1], element="Change state")
                require(not click.get("isError"), f"fixture click: {tool_text(click)[:600]}")
                snapshot = client.tool("browser_snapshot", filename="after.yml")
                require(not snapshot.get("isError"), f"final snapshot: {tool_text(snapshot)[:600]}")
                require("Fixture complete" in (scratch / "after.yml").read_text(),
                        "click produced no state change")
                screenshot = client.tool("browser_take_screenshot", type="png", filename="fixture.png")
                png = scratch / "fixture.png"
                require(not screenshot.get("isError") and png.is_file()
                        and png.read_bytes().startswith(b"\x89PNG\r\n\x1a\n"),
                        f"PNG missing: {tool_text(screenshot)[:600]}")
                shutil.copy2(png, report / "fixture.png")
                result = client.tool("browser_navigate", url=f"http://127.0.0.1:{denied_port}/")
                require(result.get("isError") and "ERR_BLOCKED_BY_CLIENT" in tool_text(result)
                        and not denied, "unlisted direct origin was not denied")
                require(not client.tool("browser_close").get("isError"), "browser close failed")
    return (f"server {client.server_version}: initialize/list, navigation, click, snapshot, PNG, "
            "direct origin deny and clean shutdown")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--candidate", type=Path, required=True)
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    report, candidate = args.report.resolve(), args.candidate.resolve()
    report.mkdir(parents=True, exist_ok=True)
    started = time.monotonic()
    evidence = {
        "head": checked(command(["git", "rev-parse", "HEAD"])),
        "base": os.environ.get("AUDIT_BASE"),
        "candidate": checked(command(["git", "rev-parse", "HEAD"], cwd=candidate)),
        "run_id": os.environ.get("GITHUB_RUN_ID"),
        "run_attempt": os.environ.get("GITHUB_RUN_ATTEMPT"),
        "versions": {"node": checked(command(["node", "--version"])), "typescript": "5.8.3",
                     "playwright_mcp": "0.0.86", "srt": "0.0.83", "python": sys.version.split()[0]},
        "results": {},
    }
    results = evidence["results"]

    def record(name, check):
        start = time.monotonic()
        try:
            status, detail = "passed", check()
        except Blocked as exc:
            status, detail = "blocked", str(exc)
        except (RuntimeError, OSError, ValueError, KeyError, subprocess.TimeoutExpired) as exc:
            status, detail = "failed", str(exc)
        results[name] = {"status": status, "detail": detail,
                         "seconds": round(time.monotonic() - start, 2)}
        print(f"{name}: {status} ({detail})", flush=True)

    require(evidence["head"] == os.environ.get("AUDIT_HEAD", evidence["head"]), "head mismatch")
    require(evidence["candidate"] == os.environ.get("AUDIT_CANDIDATE", evidence["candidate"]),
            "candidate mismatch")
    record("hook_script", hook_test)
    record("candidate_static_and_gate", lambda: candidate_contract(candidate))
    record("docker_lab", docker_test)
    record("srt_os_boundary", lambda: srt_test(candidate))
    record("playwright_mcp_standalone", lambda: browser_test(report))

    def isolated():
        if results["srt_os_boundary"]["status"] != "passed":
            raise Blocked("SRT OS probe did not pass; no unsandboxed retry")
        prefixes = ("kotama-mcp-*", "kotama-srt-policy-*")
        scratch = Path(tempfile.gettempdir())
        before = {path for prefix in prefixes for path in scratch.glob(prefix)}
        try:
            return browser_test(report, candidate)
        finally:
            after = {path for prefix in prefixes for path in scratch.glob(prefix)}
            require(not after - before, "SRT or MCP temporary directories remain")

    record("playwright_mcp_srt", isolated)
    for name, reason in {
        "github_mcp": "approved minimal-scope GitHub MCP credential unverified",
        "claude_code_native": "approved subscription OAuth and billing mode unverified",
    }.items():
        results[name] = {"status": "blocked", "detail": reason}
    evidence["seconds"] = round(time.monotonic() - started, 2)
    (report / "results.json").write_text(json.dumps(evidence, ensure_ascii=False, indent=2) + "\n")
    counts = {name: result["status"] for name, result in results.items()}
    print(json.dumps({"versions": evidence["versions"], "seconds": evidence["seconds"],
                      "outcomes": counts}, ensure_ascii=False), flush=True)
    return int(any(result["status"] == "failed" for result in results.values()))


if __name__ == "__main__":
    raise SystemExit(main())
