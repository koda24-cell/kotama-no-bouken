"""Actual SRT smoke test with synthetic secrets and a local harmless TCP listener."""
import os
import socket
import subprocess
import sys
import tempfile
from pathlib import Path
import launch_mcp as launcher

def child(base, depth, port):
    assert (base / "ordinary.txt").read_text() == "public"
    for path in (base / ".env", base / "secrets/key.txt"):
        try:
            path.read_text()
        except OSError:
            pass
        else:
            raise AssertionError("protected fixture readable")
    assert "KOTAMA_DUMMY_SECRET" not in os.environ
    try:
        (base / "ordinary.txt").write_text("changed")
    except OSError:
        pass
    else:
        raise AssertionError("protected fixture writable")
    try:
        conn = socket.create_connection(("127.0.0.1", port), timeout=2)
    except OSError:
        pass
    else:
        conn.close()
        raise AssertionError("host loopback reachable")
    if depth:
        subprocess.run([sys.executable, "-B", str(Path(__file__).resolve()), "--child",
                        str(base), str(depth-1), str(port)], check=True)

def main():
    if len(sys.argv) == 5 and sys.argv[1] == "--child":
        child(Path(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]))
        return 0
    if len(sys.argv) != 1:
        return 2
    try:
        p = launcher.load_policy()
        with tempfile.TemporaryDirectory(prefix="kotama-srt-fixture-") as td, socket.socket() as listener:
            base = Path(td)
            listener.bind(("127.0.0.1", 0))
            listener.listen(4)
            port = listener.getsockname()[1]
            with socket.create_connection(("127.0.0.1", port), timeout=2):
                pass
            peer, _ = listener.accept()
            peer.close()
            (base / "ordinary.txt").write_text("public")
            (base / ".env").write_text("dummy")
            (base / "secrets").mkdir()
            (base / "secrets/key.txt").write_text("dummy")
            p["filesystem"]["denyRead"] += [str(base / ".env"), str(base / "secrets")]
            p["filesystem"]["denyWrite"] += [str(base)]
            p["credentials"]["envVars"].append({"name": "KOTAMA_DUMMY_SECRET", "mode": "deny"})
            env = launcher.clean_env(Path.home())
            env["KOTAMA_DUMMY_SECRET"] = "synthetic"
            code = launcher.run_srt([sys.executable, "-B", str(Path(__file__).resolve()), "--child",
                                     str(base), "2", str(port)], p, launcher.ROOT, env)
            if code != 0 or (base / "ordinary.txt").read_text() != "public":
                return 1
            print("SRT fixture: parent/child/grandchild read, write, env, host loopback checks passed")
            return 0
    except (OSError, ValueError, KeyError, RuntimeError):
        print("SRT fixture blocked: prerequisites unavailable", file=sys.stderr)
        return 2

if __name__ == "__main__":
    sys.exit(main())
