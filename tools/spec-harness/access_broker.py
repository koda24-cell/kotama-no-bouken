"""Read-only host adapter for the common policy pilot.

The operator supplies an already-open private workspace directory and an
operator-controlled audit sink. This is not a process sandbox or a public API.
"""
import os
import stat

from access_policy import Grant, decide, result

MAX_BYTES = 1024 * 1024

class ReadBroker:
    def __init__(self, root_fd, grant, audit):
        if os.name != "posix" or not hasattr(os, "O_NOFOLLOW"):
            raise RuntimeError("supported POSIX host required")
        if type(grant) is not Grant or not grant.valid() or not callable(audit):
            raise ValueError("trusted grant and audit sink required")
        info = os.fstat(root_fd)
        if not stat.S_ISDIR(info.st_mode):
            raise ValueError("directory descriptor required")
        self._root = os.dup(root_fd)
        self._device = info.st_dev
        self._grant = grant
        self._audit = audit

    def close(self):
        if self._root is not None:
            os.close(self._root)
            self._root = None

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

    def _respond(self, event, data=None):
        # Never pass content or caller-controlled path to the sink.
        try:
            self._audit(dict(event))
        except Exception:
            return result("deny", "audit_unavailable", event["operation"]), None
        return event, data

    def read(self, request):
        if self._root is None:
            return self._respond(result("deny", "broker_closed"))
        # Copy once so a caller changing its dictionary cannot replace the path
        # after the policy check. The schema accepts only immutable strings.
        request = dict(request) if type(request) is dict else None
        event = decide(self._grant, request)
        if event["decision"] != "allow":
            return self._respond(event)
        if event["operation"] != "file.read":
            return self._respond(result("deny", "adapter_not_supported", event["operation"]))
        try:
            data = self._read_file(request["path"])
        except (OSError, ValueError):
            return self._respond(result("deny", "file_unavailable", "file.read"))
        return self._respond(event, data)

    def _read_file(self, path):
        # Every component is opened relative to a directory descriptor.
        # No link following; no absolute paths; no inherited host file paths.
        parts = path.split("/")
        directory = os.dup(self._root)
        try:
            for part in parts[:-1]:
                child = os.open(part, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW,
                                dir_fd=directory)
                os.close(directory)
                directory = child
                if os.fstat(directory).st_dev != self._device:
                    raise ValueError("unexpected filesystem")
            fd = os.open(parts[-1], os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK,
                         dir_fd=directory)
            try:
                info = os.fstat(fd)
                if (not stat.S_ISREG(info.st_mode) or info.st_nlink != 1
                        or info.st_dev != self._device or info.st_size > MAX_BYTES):
                    raise ValueError("unsupported file")
                chunks = []
                remaining = MAX_BYTES + 1
                while remaining:
                    block = os.read(fd, min(65536, remaining))
                    if not block:
                        break
                    chunks.append(block)
                    remaining -= len(block)
                data = b"".join(chunks)
                after = os.fstat(fd)
                if (len(data) > MAX_BYTES or len(data) != info.st_size
                        or after.st_size != info.st_size
                        or after.st_mtime_ns != info.st_mtime_ns
                        or after.st_ctime_ns != info.st_ctime_ns
                        or after.st_nlink != 1):
                    raise ValueError("file changed during read")
                return data
            finally:
                os.close(fd)
        finally:
            os.close(directory)
