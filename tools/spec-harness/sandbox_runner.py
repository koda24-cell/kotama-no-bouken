"""Opt-in offline sandbox pilot. Trusted host/daemon/image; no arbitrary commands."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import uuid

FILES = ("harness.py", "vplan.py", "test_loop_decision.py", "test_test_loop_decision.py")
PREFIX = "tools/spec-harness/"
DOCKER = ("docker", "--host", "unix:///var/run/docker.sock")
PROBE = """
import os, socket
from pathlib import Path
assert os.getuid() == 10001 and os.getgid() == 10001
status = dict(line.split(':', 1) for line in Path('/proc/self/status').read_text().splitlines() if ':' in line)
assert int(status['CapEff'].strip(), 16) == 0
assert status['NoNewPrivs'].strip() == '1'
assert {name for _, name in socket.if_nameindex()} == {'lo'}
assert not any(k in os.environ for k in ('GH_TOKEN', 'GITHUB_TOKEN', 'SSH_AUTH_SOCK', 'OPENAI_API_KEY'))
assert not Path('/var/run/docker.sock').exists()
assert Path('/workspace/canary.txt').read_text() == 'sandbox\\n'
for target in ('/workspace/canary.txt', '/sandbox-probe'):
    try:
        Path(target).write_text('unexpected')
    except OSError:
        pass
    else:
        raise AssertionError('write unexpectedly allowed: ' + target)
Path('/tmp/probe').write_text('ok')
print('sandbox probe passed')
"""

def command(config, *args):
    return [*DOCKER, "--config", str(config), *args]

def create_args(config, name, image, source, profile):
    if not re.fullmatch(r"sha256:[0-9a-f]{64}", image):
        raise ValueError("use an explicitly approved local image ID")
    if profile not in ("probe", "test-loop"):
        raise ValueError("unknown profile")
    if "," in str(source):
        raise ValueError("unsupported mount path")
    task = ["-I", "-B", "-c", PROBE] if profile == "probe" else [
        "-I", "-B", "-m", "unittest", "discover", "-s", "/workspace", "-p", "test_test_loop_decision.py"]
    return command(config, "create", "--pull=never", "--name", name,
                   "--network=none", "--cap-drop=ALL", "--security-opt=no-new-privileges",
                   "--read-only", "--user", "10001:10001", "--workdir", "/workspace",
                   "--cpus=1", "--memory=512m", "--memory-swap=512m", "--pids-limit=64",
                   "--ulimit", "nofile=256:256", "--log-driver=none",
                   "--tmpfs", "/tmp:rw,noexec,nosuid,nodev,size=64m,mode=1777",
                   "--mount", f"type=bind,source={source},target=/workspace,readonly",
                   "--entrypoint", "python", image, *task)

def execute(profile, image, commit, timeout):
    if os.name != "posix" or not Path("/var/run/docker.sock").is_socket():
        raise ValueError("trusted local Linux Docker socket required; no remote fallback")
    if not re.fullmatch(r"sha256:[0-9a-f]{64}", image):
        raise ValueError("approved local image ID required")
    if not 1 <= timeout <= 180:
        raise ValueError("timeout must be 1..180 seconds")
    if profile == "test-loop" and not re.fullmatch(r"[0-9a-f]{40}", commit or ""):
        raise ValueError("test-loop requires approved full commit SHA")
    if profile == "probe" and commit:
        raise ValueError("probe takes no commit")
    with tempfile.TemporaryDirectory(prefix="kotama-sandbox-", dir="/tmp") as root:
        root = Path(root)
        config = root / "docker-config"
        config.mkdir(mode=0o700)
        source = root / "input"
        source.mkdir(mode=0o755)
        if profile == "probe":
            (source / "canary.txt").write_text("sandbox\n", encoding="utf-8")
        else:
            for filename in FILES:
                data = subprocess.check_output(["git", "show", f"{commit}:{PREFIX}{filename}"], timeout=15)
                if len(data) > 1024 * 1024:
                    raise ValueError("snapshot file too large")
                (source / filename).write_bytes(data)
        for file in source.iterdir():
            file.chmod(0o644)
        # No host credentials, config, env or workspace mounted into the container.
        env = {"PATH": os.defpath, "LANG": "C", "HOME": str(root)}
        info = subprocess.check_output(command(config, "image", "inspect", image), env=env, timeout=15)
        metadata = json.loads(info)
        if len(metadata) != 1 or metadata[0]["Id"] != image or metadata[0]["Config"].get("Volumes"):
            raise ValueError("image identity mismatch or image declares writable volumes")
        name = "kotama-sandbox-" + uuid.uuid4().hex
        print(f"profile={profile} image={image} commit={commit or 'synthetic'} container={name}", flush=True)
        result = 1
        try:
            subprocess.run(create_args(config, name, image, source, profile), env=env,
                           timeout=30, check=True, stdout=subprocess.DEVNULL)
            result = subprocess.run(command(config, "start", "-a", name), env=env, timeout=timeout).returncode
        finally:
            # Always attempt removal, including start timeout or failed create.
            removed = subprocess.run(command(config, "rm", "-f", name), env=env, timeout=30,
                                     stdout=subprocess.DEVNULL)
            if removed.returncode:
                raise RuntimeError("cleanup not confirmed; inspect the reported container name")
        return result

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("profile", choices=("probe", "test-loop"))
    parser.add_argument("--image-id", required=True)
    parser.add_argument("--commit")
    parser.add_argument("--timeout", type=int, default=120)
    args = parser.parse_args()
    try:
        return execute(args.profile, args.image_id, args.commit, args.timeout)
    except (ValueError, RuntimeError, OSError, subprocess.SubprocessError) as exc:
        # Do not print command arguments or captured output on failure.
        print("sandbox blocked/failed:", type(exc).__name__)
        return 1

if __name__ == "__main__":
    raise SystemExit(main())
