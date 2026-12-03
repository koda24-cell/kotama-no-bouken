"""Reviewed adapter registry. Task data selects IDs, never executable code."""
from dataclasses import asdict, dataclass
import re
import sys

@dataclass(frozen=True)
class Adapter:
    check: str
    version: int
    role: str
    domains: tuple
    mode: str
    commands: tuple = ()
    timeout: int = 180
    reason: str = ''
    ci: tuple = ()

ADAPTERS = (
    Adapter('harness-tests', 1, 'verification', ('harness',), 'local',
            (('{python}', '-B', '-m', 'unittest', 'discover', '-s', 'tools/spec-harness', '-v'),),
            ci=('.github/workflows/spec-harness.yml', 'spec-gate', ('Validate specification and scope', 'Unit tests', 'Record actual step outcomes', 'Upload execution record'))),
    Adapter('changed-file-qa', 1, 'verification', ('code', 'ui'), 'local',
            (('{python}', '-B', 'tools/qa/check_changes.py', '--self-test'),
             ('{python}', '-B', 'tools/qa/check_changes.py', '--base', '{base}')),
            ci=('.github/workflows/lightweight-qa.yml', 'qa', ('Check changed files',))),
    Adapter('browser-smoke', 1, 'verification', ('ui',), 'external',
            reason='existing Playwright CI; inspect actual result',
            ci=('.github/workflows/lightweight-qa.yml', 'qa', ('Real desktop click and mobile tap smoke',))),
    Adapter('domain-qa', 1, 'domain-specialist', ('3d', 'illustration', 'animation', 'audio'), 'external',
            reason='existing domain workflow; inspect real artifacts and logs'),
    Adapter('human-review', 1, 'authorized-reviewer', ('3d', 'illustration', 'animation', 'audio'), 'external',
            reason='authorized reviewer; never self-approve'),
)

def index(adapters=ADAPTERS):
    result = {}
    for a in adapters:
        if not isinstance(a, Adapter) or not re.fullmatch(r'[a-z][a-z0-9-]*', a.check) or a.check in result:
            raise ValueError('invalid or duplicate adapter')
        if type(a.version) is not int or a.version < 1 or not 1 <= a.timeout <= 180:
            raise ValueError('invalid adapter version or timeout')
        if a.mode not in ('local', 'external') or a.role not in ('verification', 'domain-specialist', 'authorized-reviewer'):
            raise ValueError('invalid adapter mode or role')
        if a.mode == 'local':
            if a.role != 'verification' or not a.commands or len(a.commands) > 4 or a.reason:
                raise ValueError('invalid local adapter')
            for cmd in a.commands:
                if not cmd or cmd[0] != '{python}' or any(not isinstance(x, str) or ('{' in x or '}' in x) and x not in ('{python}', '{base}') for x in cmd):
                    raise ValueError('invalid command template')
        elif a.commands or not a.reason:
            raise ValueError('external adapter cannot execute commands')
        if a.role == 'authorized-reviewer' and a.mode != 'external':
            raise ValueError('human review must stay external')
        result[a.check] = a
    return result

REGISTRY = index()
WORKFLOWS = {a.check: a.ci for a in ADAPTERS if a.ci}
EXTERNAL = {a.check: a.reason for a in ADAPTERS if a.mode == 'external'}

def select(spec, adapters=ADAPTERS):
    registered = index(adapters)
    requested = {r['check'] for r in spec['requirements']}
    if requested - registered.keys():
        raise ValueError('unregistered check')
    return [{'check': a.check, 'requirements': sorted(r['id'] for r in spec['requirements'] if r['check'] == a.check),
             'mode': a.mode, 'status': 'not_checked'} for a in adapters
            if a.check in requested or spec['domain'] in a.domains]

def describe(checks):
    return [asdict(REGISTRY[c]) for c in checks]

def commands(check, base, qa_report=None):
    a = REGISTRY.get(check)
    if a is None or a.mode != 'local':
        raise ValueError('external or unknown check')
    result = []
    for cmd in a.commands:
        if '{base}' in cmd and (not isinstance(base, str) or not re.fullmatch(r'[0-9a-f]{40}', base)):
            raise ValueError('full base commit SHA required')
        args = [sys.executable if arg == '{python}' else base if arg == '{base}' else arg for arg in cmd]
        if check == 'changed-file-qa' and '{base}' in cmd and qa_report is not None:
            args.extend(['--report', str(qa_report)])
        result.append(args)
    return result
