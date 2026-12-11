"""Hosted Linux Docker acceptance only. Never run as part of unit discovery."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile
import uuid

import sandbox_runner as runner

def require(condition, message):
    if not condition:
        raise RuntimeError(message)

def docker(*args):
    return subprocess.check_output([*runner.DOCKER, *args], text=True, timeout=30)

def container_names():
    return set(docker("ps", "-a", "--format", "{{.Names}}",
                      "--filter", "name=kotama-sandbox-").splitlines())

def inspect_boundary(image):
    with tempfile.TemporaryDirectory(prefix="kotama-sandbox-inspect-", dir="/tmp") as path:
        config = Path(path) / "config"
        source = Path(path) / "input"
        config.mkdir(mode=0o700)
        source.mkdir(mode=0o755)
        name = "kotama-sandbox-" + uuid.uuid4().hex
        env = {"PATH": os.defpath, "LANG": "C", "HOME": path}
        try:
            subprocess.run(runner.create_args(config, name, image, source, "probe"),
                           env=env, check=True, timeout=30, stdout=subprocess.DEVNULL)
            details = json.loads(docker("inspect", name))[0]
            host = details["HostConfig"]
            expected = {"NetworkMode": "none", "ReadonlyRootfs": True,
                        "Privileged": False, "NanoCpus": 1000000000,
                        "Memory": 512 * 1024**2, "MemorySwap": 512 * 1024**2,
                        "PidsLimit": 64}
            for key, value in expected.items():
                require(host[key] == value, "incorrect HostConfig: " + key)
            require("ALL" in host["CapDrop"], "capabilities not dropped")
            require(any(v.startswith("no-new-privileges") for v in host["SecurityOpt"]),
                    "no-new-privileges missing")
            require(details["Config"]["User"] == "10001:10001", "incorrect uid/gid")
            mounts = details["Mounts"]
            require(len(mounts) == 1 and mounts[0]["Type"] == "bind"
                    and mounts[0]["Destination"] == "/workspace"
                    and mounts[0]["Source"] == str(source) and not mounts[0]["RW"],
                    "unexpected bind mount")
            require(set(host["Tmpfs"]) == {"/tmp"}, "unexpected tmpfs")
            print("PASS: Docker inspect confirms configured boundaries", flush=True)
        finally:
            subprocess.run([*runner.DOCKER, "rm", "-f", name], env=env,
                           check=True, timeout=30, stdout=subprocess.DEVNULL)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--image-id", required=True)
    parser.add_argument("--commit", required=True)
    args = parser.parse_args()
    before = container_names()
    original = runner.PROBE
    # Synthetic parent-only credential: never use a real secret as a canary.
    os.environ["GH_TOKEN"] = "synthetic-not-a-secret"
    try:
        inspect_boundary(args.image_id)
        require(runner.execute("probe", args.image_id, None, 120) == 0,
                "runtime isolation probe failed")
        require(container_names() == before, "probe leaked a container")
        print("PASS: runtime isolation and normal cleanup", flush=True)
        # cgroup v2 is expected on the hosted Ubuntu runner. Do not skip on mismatch.
        runner.PROBE = original + """
assert Path('/sys/fs/cgroup/memory.max').read_text().strip() == '536870912'
assert Path('/sys/fs/cgroup/pids.max').read_text().strip() == '64'
quota, period = map(int, Path('/sys/fs/cgroup/cpu.max').read_text().split())
assert quota == period
print('runtime cgroup limits passed')
"""
        require(runner.execute("probe", args.image_id, None, 120) == 0,
                "runtime resource probe failed")
        require(runner.execute("test-loop", args.image_id, args.commit, 120) == 0,
                "fixed commit test-loop failed")
        require(container_names() == before, "resource or test-loop container leaked")
        print("PASS: cgroup and fixed commit tests", flush=True)
        runner.PROBE = "raise SystemExit(7)"
        require(runner.execute("probe", args.image_id, None, 120) == 7,
                "nonzero exit not preserved")
        require(container_names() == before, "failed task leaked a container")
        print("PASS: failure cleanup", flush=True)
        runner.PROBE = "import time; time.sleep(30)"
        try:
            runner.execute("probe", args.image_id, None, 3)
        except subprocess.TimeoutExpired as exc:
            require("start" in exc.cmd, "timeout outside container start")
        else:
            raise RuntimeError("timeout did not stop task")
        require(container_names() == before, "timed-out task leaked a container")
        print("PASS: timeout cleanup", flush=True)
    finally:
        runner.PROBE = original
        os.environ.pop("GH_TOKEN", None)
    print("Sandbox hosted integration acceptance passed", flush=True)

if __name__ == "__main__":
    main()
