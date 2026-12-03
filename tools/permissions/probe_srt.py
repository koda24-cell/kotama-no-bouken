"""Actual SRT smoke test, no network transmission or real credentials."""
import json
import os
import sys
import tempfile
from pathlib import Path
import launch_mcp as launcher

CHILD = r'''
import os, pathlib, subprocess, sys
base = pathlib.Path(sys.argv[1])
depth = int(sys.argv[2])
assert (base / "ordinary.txt").read_text() == "public"
for path in (base / ".env", base / "secrets" / "key.txt"):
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
if depth:
    subprocess.run([sys.executable, "-c", sys.argv[3], str(base), str(depth-1), sys.argv[3]], check=True)
'''

def main():
    try:
        p = launcher.load_policy()
        with tempfile.TemporaryDirectory(prefix="kotama-srt-fixture-") as td:
            base = Path(td)
            (base / "ordinary.txt").write_text("public")
            (base / ".env").write_text("dummy")
            (base / "secrets").mkdir()
            (base / "secrets/key.txt").write_text("dummy")
            p["filesystem"]["denyRead"] += [str(base / ".env"), str(base / "secrets")]
            p["filesystem"]["denyWrite"] += [str(base)]
            p["credentials"]["envVars"].append({"name": "KOTAMA_DUMMY_SECRET", "mode": "deny"})
            env = launcher.clean_env(Path.home())
            env["KOTAMA_DUMMY_SECRET"] = "synthetic"
            code = launcher.run_srt([sys.executable, "-c", CHILD, str(base), "2", CHILD], p, launcher.ROOT, env)
            if code != 0 or (base / "ordinary.txt").read_text() != "public":
                return 1
            print("SRT fixture: parent/child/grandchild file, environment, write checks passed")
            return 0
    except (OSError, ValueError, KeyError, RuntimeError):
        print("SRT fixture blocked: prerequisites unavailable", file=sys.stderr)
        return 2

if __name__ == "__main__":
    sys.exit(main())
