"""Operator-owned entry point for the common read-only access pilot."""
from contextlib import ExitStack
from dataclasses import asdict
import hashlib
import json
import os
from pathlib import Path
import stat

from access_audit import AuditJournal
from access_broker import ReadBroker
from access_policy import Grant, result

def private_directory(path):
    p = Path(path).absolute()
    if p.resolve(strict=True) != p:
        raise ValueError("canonical private directory required")
    info = p.stat()
    if (not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid()
            or info.st_mode & 0o077):
        raise ValueError("private administrator directory required")
    return p

class AccessSession:
    """One grant, one approved workspace, one journal; no public CLI or server."""
    def __init__(self, grant, workspace, audit_directory, *, resume=False):
        if os.name != "posix" or not hasattr(os, "O_NOFOLLOW"):
            raise RuntimeError("supported POSIX host required")
        if type(grant) is not Grant or not grant.valid():
            raise ValueError("trusted grant required")
        work = private_directory(workspace)
        audit = private_directory(audit_directory)
        if work == audit or work in audit.parents or audit in work.parents:
            raise ValueError("workspace and audit directory must be separate")
        self._stack = ExitStack()
        self._broker = None
        try:
            fd = os.open(work, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
            self._stack.callback(os.close, fd)
            info = os.fstat(fd)
            if info.st_uid != os.getuid() or info.st_mode & 0o077:
                raise ValueError("workspace ownership changed")
            binding = {"grant": asdict(grant), "workspace": str(work),
                       "device": info.st_dev, "inode": info.st_ino}
            digest = hashlib.sha256(json.dumps(
                binding, sort_keys=True, separators=(",", ":")
            ).encode("utf-8")).hexdigest()
            self.journal_path = audit / (digest + ".jsonl")
            journal = self._stack.enter_context(
                AuditJournal(self.journal_path, resume=resume))
            self._broker = self._stack.enter_context(ReadBroker(fd, grant, journal))
        except BaseException:
            self._stack.close()
            raise

    def request(self, request):
        if self._broker is None:
            return result("deny", "broker_closed"), None
        return self._broker.read(request)

    def close(self):
        self._broker = None
        self._stack.close()

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()
