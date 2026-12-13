"""Bounded durable audit journal for a trusted, single-writer POSIX host.

The administrator selects a private directory outside the AI work tree.
This is a local evidence record, not a tamper-proof logging service.
"""
import json
import os
from pathlib import Path
import stat

from access_policy import OPS

MAX_BYTES = 1024 * 1024
DECISIONS = frozenset(("allow", "ask", "deny"))
REASONS = frozenset((
    "invalid_grant", "invalid_request", "unknown_operation", "scope_mismatch",
    "prohibited_operation", "invalid_path", "secret_path", "protected_path",
    "path_outside_grant", "destructive_review_required", "scoped_file_operation",
    "unknown_qa_profile", "fixed_offline_profile", "broker_review_required",
    "default_deny", "audit_unavailable", "broker_closed",
    "adapter_not_supported", "file_unavailable",
))
OPERATIONS = OPS | {"unknown"}

def validate_event(event):
    if type(event) is not dict or set(event) != {"decision", "reason", "operation"}:
        raise ValueError("invalid audit event")
    for key, allowed in (("decision", DECISIONS), ("reason", REASONS),
                         ("operation", OPERATIONS)):
        if type(event[key]) is not str or event[key] not in allowed:
            raise ValueError("invalid audit value")

def encode(seq, event):
    validate_event(event)
    return (json.dumps({"seq": seq, **event}, sort_keys=True,
                       separators=(",", ":")) + "\n").encode("ascii")

def verify(raw):
    if len(raw) > MAX_BYTES:
        raise ValueError("audit journal capacity exceeded")
    if raw and not raw.endswith(b"\n"):
        raise ValueError("incomplete audit record")
    for seq, line in enumerate(raw.splitlines(keepends=True), 1):
        record = json.loads(line)
        if type(record) is not dict or type(record.get("seq")) is not int or record["seq"] != seq:
            raise ValueError("audit sequence mismatch")
        event = {k: v for k, v in record.items() if k != "seq"}
        if encode(seq, event) != line:
            raise ValueError("noncanonical audit record")
    return raw.count(b"\n")

class AuditJournal:
    def __init__(self, path, *, resume=False):
        if os.name != "posix" or not hasattr(os, "O_NOFOLLOW"):
            raise RuntimeError("supported POSIX host required")
        import fcntl

        self._fd = None
        self._failed = False
        path = Path(path)
        parent = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        try:
            info = os.fstat(parent)
            if info.st_uid != os.getuid() or info.st_mode & 0o077:
                raise ValueError("private administrator directory required")
            flags = os.O_RDWR | os.O_APPEND | os.O_NOFOLLOW | os.O_NONBLOCK
            if not resume:
                flags |= os.O_CREAT | os.O_EXCL
            fd = os.open(path.name, flags, 0o600, dir_fd=parent)
            try:
                info = os.fstat(fd)
                if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid()
                        or info.st_nlink != 1 or info.st_mode & 0o077
                        or info.st_size > MAX_BYTES):
                    raise ValueError("unsafe audit journal")
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                raw = b""
                while len(raw) <= MAX_BYTES:
                    block = os.read(fd, min(65536, MAX_BYTES + 1 - len(raw)))
                    if not block:
                        break
                    raw += block
                self.count = verify(raw)
                self._size = len(raw)
                if self._size != os.fstat(fd).st_size:
                    raise ValueError("journal changed during verification")
                if not resume:
                    os.fsync(fd)
                    os.fsync(parent)
                self._fd = fd
            except BaseException:
                os.close(fd)
                raise
        finally:
            os.close(parent)

    def __call__(self, event):
        if self._fd is None or self._failed:
            raise RuntimeError("audit unavailable")
        line = encode(self.count + 1, event)
        try:
            if os.fstat(self._fd).st_size != self._size:
                raise ValueError("journal changed")
            if self._size + len(line) > MAX_BYTES:
                raise ValueError("audit capacity exceeded")
            if os.write(self._fd, line) != len(line):
                raise OSError("incomplete audit write")
            os.fsync(self._fd)
        except Exception:
            self._failed = True
            raise
        self.count += 1
        self._size += len(line)

    def close(self):
        if self._fd is not None:
            os.close(self._fd)
            self._fd = None

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()
