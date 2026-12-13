"""Create an independent local Git task copy; not an OS security boundary."""
import argparse
import os
from pathlib import Path
import re
import subprocess
import tempfile

AGENTS = ("gpt", "claude", "gemini", "codex")
TASK = re.compile(r"[a-z0-9][a-z0-9-]{0,47}")
SHA = re.compile(r"[0-9a-f]{40}")

def git(cwd, env, *args):
    return subprocess.check_output(
        ["git", "-c", "core.hooksPath=/dev/null", "-c", "protocol.file.allow=always",
         "-c", "fetch.recurseSubmodules=false", "-c", "submodule.recurse=false",
         *args], cwd=cwd, env=env, timeout=180, stderr=subprocess.DEVNULL)

def create(source, root, agent, task, commit):
    if os.name != "posix":
        raise ValueError("pilot requires a trusted POSIX Git environment")
    if agent not in AGENTS or not TASK.fullmatch(task) or not SHA.fullmatch(commit):
        raise ValueError("invalid agent, task, or full SHA")
    source = Path(source).resolve(strict=True)
    root = Path(root).resolve(strict=True)
    if not source.is_dir() or not root.is_dir():
        raise ValueError("source and workspace root must exist")
    if source == root or source in root.parents or root in source.parents:
        raise ValueError("workspace root and source must be disjoint")
    if root.stat().st_uid != os.getuid() or root.stat().st_mode & 0o022:
        raise ValueError("workspace root must be owned by the operator and not group/world writable")
    name = agent + "--" + task
    target = root / name
    # Only trusted administrator starts this process. No inherited Git config,
    # credentials, hooks, remote URL, or environment are copied.
    with tempfile.TemporaryDirectory(prefix="agent-git-") as home:
        env = {"PATH": os.defpath, "LANG": "C", "HOME": home,
               "XDG_CONFIG_HOME": home, "GIT_CONFIG_NOSYSTEM": "1",
               "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_TERMINAL_PROMPT": "0",
               "GIT_ALLOW_PROTOCOL": "file"}
        if git(source, env, "rev-parse", "--show-toplevel").decode().strip() != str(source):
            raise ValueError("source must be the root of a trusted local checkout")
        if git(source, env, "cat-file", "-t", commit).strip() != b"commit":
            raise ValueError("not an existing commit")
        # Reject symlinks and submodules for this restricted first pilot.
        tree = git(source, env, "ls-tree", "-r", "-z", commit)
        if any(entry.startswith((b"120000 ", b"160000 ")) for entry in tree.split(b"\0")):
            raise ValueError("symlinks or submodules require a separate reviewed profile")
        # Atomic reservation. No overwrite and no automatic deletion on failure.
        target.mkdir(mode=0o700)
        try:
            git(target, env, "init", "--template=", "--object-format=sha1")
            git(target, env, "fetch", "--no-tags", "--depth=1",
                "--no-recurse-submodules", "--", str(source), commit)
            actual = git(target, env, "rev-parse", "FETCH_HEAD").decode().strip()
            if actual != commit:
                raise RuntimeError("fetched commit differs from approved SHA")
            git(target, env, "switch", "--create", "workspace/" + agent + "/" + task, commit)
            if git(target, env, "remote").strip() or (target / ".git/objects/info/alternates").exists():
                raise RuntimeError("unexpected remote or shared object store")
            if git(target, env, "rev-parse", "HEAD").decode().strip() != commit:
                raise RuntimeError("checkout identity mismatch")
            if git(target, env, "status", "--porcelain").strip():
                raise RuntimeError("workspace not clean")
        except Exception:
            # Keep partial directory for operator inspection; never delete source.
            raise RuntimeError("workspace incomplete; inspect reserved task directory") from None
    return target

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source", required=True)
    p.add_argument("--root", required=True)
    p.add_argument("--agent", choices=AGENTS, required=True)
    p.add_argument("--task", required=True)
    p.add_argument("--commit", required=True)
    args = p.parse_args()
    try:
        target = create(args.source, args.root, args.agent, args.task, args.commit)
    except (ValueError, RuntimeError, OSError, subprocess.SubprocessError) as exc:
        print("workspace blocked/failed:", type(exc).__name__)
        return 1
    print("workspace ready:", target.name)
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
