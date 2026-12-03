"""Bounded execution and reproducible local checkpoint identity, not an OS sandbox."""
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import platform
import signal
import subprocess
import sys
import tempfile

ENV_KEYS = ('PATH', 'SYSTEMROOT', 'WINDIR', 'TEMP', 'TMP', 'TMPDIR', 'LANG', 'LC_ALL')
def child_env(source=None):
    source = os.environ if source is None else source
    env = {k: source[k] for k in ENV_KEYS if k in source}
    env.update(PYTHONHASHSEED='0', PYTHONNOUSERSITE='1', GIT_CONFIG_NOSYSTEM='1', GIT_CONFIG_GLOBAL=os.devnull)
    return env

def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode('utf-8')).hexdigest()

def bounded(argv, timeout=180, *, capture=False):
    if not 0 < timeout <= 180 or not isinstance(argv, (tuple, list)) or not argv:
        raise ValueError('invalid execution bounds')
    if any(not isinstance(x, str) or '\0' in x for x in argv):
        raise ValueError('invalid argument')
    with subprocess.Popen(argv, env=child_env(), shell=False, start_new_session=(os.name == 'posix'),
                          stdout=subprocess.PIPE if capture else None, stderr=subprocess.PIPE if capture else None,
                          text=True) as process:
        try:
            out, err = process.communicate(timeout=timeout)
        except subprocess.TimeoutExpired:
            if os.name == 'posix':
                try:
                    os.killpg(process.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
            else:
                process.kill()
            process.communicate()
            raise
        if process.returncode:
            raise subprocess.CalledProcessError(process.returncode, argv)
        return out.strip() if capture else None

from check_registry import required_tools

TOOL_PROBES = {
    'node': lambda: ['node', '--version'],
    'pillow': lambda: [sys.executable, '-B', '-s', '-c', 'from PIL import __version__; print(__version__)'],
}

def environment_snapshot(checks, *, registry=None):
    snapshot = {'python': platform.python_version(), 'implementation': platform.python_implementation(),
                'platform': platform.system(), 'machine': platform.machine(),
                'git': bounded(['git', '--version'], 10, capture=True),
                'env_sha256': digest(child_env()), 'interpreter_sha256': digest(str(Path(sys.executable).resolve()))}
    for tool in required_tools(checks, registry):
        snapshot[tool] = bounded(TOOL_PROBES[tool](), 10, capture=True)
    return snapshot

def identity(report, adapters, environment):
    return digest({'format': report['format'], 'spec': report['spec'], 'head': report['head'], 'base': report['base'],
                   'spec_sha256': report['spec_sha256'], 'checks': report['checks'], 'adapters': adapters, 'environment': environment})

@contextmanager
def report_lock(path):
    lock = path.with_name(path.name + '.lock')
    try:
        fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    except FileExistsError as exc:
        raise ValueError('report already locked; verify no active process before removing stale lock') from exc
    try:
        os.close(fd)
        yield
    finally:
        lock.unlink()

def atomic_save(path, report):
    fd, name = tempfile.mkstemp(prefix='.' + path.name + '-', suffix='.tmp', dir=path.parent)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            json.dump(report, stream, ensure_ascii=False, indent=2)
            stream.write('\n')
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)
