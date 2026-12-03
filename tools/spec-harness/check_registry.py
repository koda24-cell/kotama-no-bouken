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
    dependencies: tuple = ()
    result: str = 'exit-code'

ADAPTERS = (
    Adapter('harness-tests', 1, 'verification', ('harness',), 'local',
            (('{python}', '-B', '-m', 'unittest', 'discover', '-s', 'tools/spec-harness', '-v'),),
            ci=('.github/workflows/spec-harness.yml', 'spec-gate', ('Validate specification and scope', 'Unit tests', 'Record actual step outcomes', 'Upload execution record'))),
    Adapter('changed-file-qa', 1, 'verification', ('code', 'ui'), 'local',
            (('{python}', '-B', 'tools/qa/check_changes.py', '--self-test'),
             ('{python}', '-B', 'tools/qa/check_changes.py', '--base', '{base}', '--report', '{report}')),
            ci=('.github/workflows/lightweight-qa.yml', 'qa', ('Check changed files',)),
            dependencies=('node', 'pillow'), result='file-status-json'),
    Adapter('browser-smoke', 1, 'verification', ('ui',), 'external',
            reason='existing Playwright CI; inspect actual result',
            ci=('.github/workflows/lightweight-qa.yml', 'qa', ('Real desktop click and mobile tap smoke',))),
    Adapter('domain-qa', 1, 'domain-specialist', ('3d', 'illustration', 'animation', 'audio'), 'external',
            reason='existing domain workflow; inspect real artifacts and logs'),
    Adapter('human-review', 1, 'authorized-reviewer', ('3d', 'illustration', 'animation', 'audio'), 'external',
            reason='authorized reviewer; never self-approve'),
)

DEPENDENCIES = ('node', 'pillow')
RESULT_TYPES = ('exit-code', 'file-status-json')

def index(adapters=ADAPTERS):
    result = {}
    for a in adapters:
        if not isinstance(a, Adapter) or not re.fullmatch(r'[a-z][a-z0-9-]*', a.check) or a.check in result:
            raise ValueError('invalid or duplicate adapter')
        if type(a.version) is not int or a.version < 1 or not 1 <= a.timeout <= 180:
            raise ValueError('invalid adapter version or timeout')
        if a.mode not in ('local', 'external') or a.role not in ('verification', 'domain-specialist', 'authorized-reviewer'):
            raise ValueError('invalid adapter mode or role')
        if a.result not in RESULT_TYPES or any(d not in DEPENDENCIES for d in a.dependencies) or len(set(a.dependencies)) != len(a.dependencies):
            raise ValueError('unknown or duplicate dependency/result type')
        if a.mode == 'local':
            if a.role != 'verification' or not a.commands or len(a.commands) > 4 or a.reason:
                raise ValueError('invalid local adapter')
            for cmd in a.commands:
                if not cmd or cmd[0] != '{python}' or any(not isinstance(x, str) or ('{' in x or '}' in x) and x not in ('{python}', '{base}', '{report}') for x in cmd):
                    raise ValueError('invalid command template')
            outputs = sum(cmd.count('{report}') for cmd in a.commands)
            if outputs != (1 if a.result == 'file-status-json' else 0):
                raise ValueError('report argument and result type disagree')
            if outputs and a.commands[-1][-2:] != ('--report', '{report}'):
                raise ValueError('report must be the final argument of the final command')
        elif a.commands or a.dependencies or a.result != 'exit-code' or not a.reason:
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

def required_tools(checks, registry=None):
    registry = REGISTRY if registry is None else registry
    return sorted({tool for c in checks for tool in registry[c].dependencies})

def commands(check, base, qa_report=None, *, registry=None):
    registry = REGISTRY if registry is None else registry
    a = registry.get(check)
    if a is None or a.mode != 'local':
        raise ValueError('external or unknown check')
    result = []
    for cmd in a.commands:
        if '{base}' in cmd and (not isinstance(base, str) or not re.fullmatch(r'[0-9a-f]{40}', base)):
            raise ValueError('full base commit SHA required')
        # Retain diagnostic caller compatibility. Execution always supplies a temp report.
        if '{report}' in cmd and qa_report is None:
            cmd = cmd[:-2]
        args = [sys.executable if arg == '{python}' else base if arg == '{base}' else str(qa_report) if arg == '{report}' else arg for arg in cmd]
        result.append(args)
    return result
