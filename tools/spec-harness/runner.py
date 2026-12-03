"""Plan and run only registered QA groups; external review remains pending."""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path
sys.dont_write_bytecode = True
from harness import git, validate

DEFAULTS = {
    'code': ('changed-file-qa',),
    'ui': ('changed-file-qa', 'browser-smoke'),
    '3d': ('domain-qa', 'human-review'),
    'illustration': ('domain-qa', 'human-review'),
    'animation': ('domain-qa', 'human-review'),
    'audio': ('domain-qa', 'human-review'),
    'docs': (),
    'harness': ('harness-tests',),
}
ORDER = ('harness-tests', 'changed-file-qa', 'browser-smoke', 'domain-qa', 'human-review')
EXTERNAL = {
    'browser-smoke': 'existing Playwright CI; inspect actual result',
    'domain-qa': 'existing domain workflow; inspect real artifacts and logs',
    'human-review': 'authorized reviewer; never self-approve',
}

def plan(spec):
    selected = set(DEFAULTS[spec['domain']]) | {r['check'] for r in spec['requirements']}
    return [{'check': c, 'requirements': [r['id'] for r in spec['requirements'] if r['check'] == c], 'mode': 'external' if c in EXTERNAL else 'local', 'status': 'not_checked'} for c in ORDER if c in selected]

def commands(check, base, qa_report=None):
    if check == 'harness-tests':
        return [[sys.executable, '-B', '-m', 'unittest', 'discover', '-s', 'tools/spec-harness', '-v']]
    if check == 'changed-file-qa':
        if not base or not re.fullmatch(r'[0-9a-f]{40}', base):
            raise ValueError('changed-file-qa requires a full base commit SHA')
        return [[sys.executable, '-B', 'tools/qa/check_changes.py', '--self-test'], [sys.executable, '-B', 'tools/qa/check_changes.py', '--base', base] + (['--report', str(qa_report)] if qa_report is not None else [])]
    raise ValueError('external or unknown check')

def save(path, report):
    tmp = path.with_name(path.name + '.tmp')
    tmp.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    os.replace(tmp, path)

def resume(report, previous):
    for key in ('spec', 'head', 'base', 'spec_sha256', 'format'):
        if report.get(key) != previous.get(key):
            raise ValueError('checkpoint mismatch: ' + key)
    old = previous.get('checks')
    if not isinstance(old, list) or len(old) != len(report['checks']):
        raise ValueError('checkpoint plan mismatch')
    for item, prior in zip(report['checks'], old):
        if any(item[k] != prior.get(k) for k in ('check', 'requirements', 'mode')):
            raise ValueError('checkpoint plan mismatch')
        if item['mode'] == 'local' and prior.get('status') == 'passed':
            item['status'] = 'passed'
            item['resumed_local_only'] = True
    return report

def qa_status(path):
    data = json.loads(path.read_text(encoding='utf-8'))
    rows = data['files']
    if any(row.get('status') == 'failed' for row in rows):
        return 'failed'
    if not rows or any(row.get('status') != 'passed' or str(row.get('integrity', '')).startswith('not_checked') for row in rows):
        return 'not_checked'
    return 'passed'

def run(report, base, path):
    save(path, report)
    for item in report['checks']:
        check = item['check']
        if item.get('resumed_local_only'):
            continue
        if check in EXTERNAL:
            item['reason'] = EXTERNAL[check]
        else:
            item['status'] = 'running'
            save(path, report)
            try:
                with tempfile.TemporaryDirectory(prefix='spec-qa-') as tmp:
                    qa_report = Path(tmp) / 'changes.json'
                    for command in commands(check, base, qa_report):
                        subprocess.run(command, check=True, timeout=180)
                    item['status'] = qa_status(qa_report) if check == 'changed-file-qa' else 'passed'
            except (ValueError, OSError, KeyError, TypeError, subprocess.TimeoutExpired) as exc:
                item['status'] = 'blocked'
                item['reason'] = type(exc).__name__
            except subprocess.CalledProcessError as exc:
                item['status'] = 'failed'
                item['exit_code'] = exc.returncode
        save(path, report)
    statuses = {item['status'] for item in report['checks']}
    return 1 if statuses & {'failed', 'blocked'} else 2 if 'not_checked' in statuses else 0

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['plan', 'run'])
    parser.add_argument('--spec', required=True, type=Path)
    parser.add_argument('--base')
    parser.add_argument('--report', type=Path)
    parser.add_argument('--resume', action='store_true', help='reuse matching local checkpoint; not trusted completion evidence')
    args = parser.parse_args()
    raw = args.spec.read_bytes()
    spec = validate(json.loads(raw))
    report = {'format': 1, 'base': args.base, 'spec': spec['id'], 'head': git('rev-parse', 'HEAD'), 'spec_sha256': hashlib.sha256(raw).hexdigest(), 'checks': plan(spec)}
    if args.command == 'plan':
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0
    if args.report is None:
        parser.error('--report is required for run')
    if git('status', '--porcelain'):
        parser.error('run requires a clean working tree; put report outside repository')
    root = Path(git('rev-parse', '--show-toplevel')).resolve()
    if Path.cwd().resolve() != root:
        parser.error('run from repository root')
    if not args.spec.resolve().is_relative_to(root):
        parser.error('spec must be inside repository')
    git('ls-files', '--error-unmatch', '--', args.spec.resolve().relative_to(root).as_posix())
    if args.report.resolve().is_relative_to(root):
        parser.error('report must be outside repository')
    if args.resume:
        report = resume(report, json.loads(args.report.read_text(encoding='utf-8')))
    code = run(report, args.base, args.report)
    print('Check group report only; not requirement-level evidence or approval:', args.report)
    return code

if __name__ == '__main__':
    sys.exit(main())
