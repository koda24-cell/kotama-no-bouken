"""Plan and run only registered QA groups; external review remains pending."""
import argparse
import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path
sys.dont_write_bytecode = True
from harness import git, validate

from check_registry import REGISTRY, EXTERNAL, commands, describe, select
from execution_policy import atomic_save as save, bounded, environment_snapshot, identity, report_lock

def plan(spec):
    return select(spec)

def resume(report, previous):
    if not report.get('execution_fingerprint') or report.get('execution_fingerprint') != previous.get('execution_fingerprint'):
        raise ValueError('checkpoint execution fingerprint missing or changed')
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
    if not isinstance(rows, list) or any(not isinstance(row, dict) or row.get('status') not in ('passed', 'failed', 'not_checked') for row in rows):
        raise ValueError('invalid file status report')
    if any(row.get('status') == 'failed' for row in rows):
        return 'failed'
    if not rows or any(row.get('status') != 'passed' or str(row.get('integrity', '')).startswith('not_checked') for row in rows):
        return 'not_checked'
    return 'passed'

def execute_adapter(check, base, report_path, *, registry=None):
    registry = REGISTRY if registry is None else registry
    adapter = registry[check]
    if adapter.mode != 'local':
        raise ValueError('external adapter cannot run')
    if adapter.result == 'file-status-json' and report_path is None:
        raise ValueError('execution requires an explicit temporary output')
    for command in commands(check, base, report_path, registry=registry):
        bounded(command, adapter.timeout)
    if adapter.result == 'exit-code':
        return 'passed'
    if adapter.result == 'file-status-json':
        return qa_status(report_path)
    raise ValueError('unsupported result contract')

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
                    item['status'] = execute_adapter(check, base, qa_report)
            except (ValueError, OSError, KeyError, TypeError, subprocess.TimeoutExpired) as exc:
                item['status'] = 'blocked'
                item['reason'] = type(exc).__name__
            except subprocess.CalledProcessError as exc:
                item['status'] = 'failed'
                item['exit_code'] = exc.returncode
        if git('rev-parse', 'HEAD') != report['head'] or git('status', '--porcelain'):
            item['status'] = 'blocked'
            item['reason'] = 'checkout_changed_during_execution'
        save(path, report)
        if item['status'] in ('failed', 'blocked'):
            break
    statuses = {item['status'] for item in report['checks']}
    return 1 if statuses & {'failed', 'blocked'} else 2 if 'not_checked' in statuses else 0

class BlockingParser(argparse.ArgumentParser):
    """Usage and precondition errors exit 1 so exit 2 always means external checks remain."""
    def error(self, message):
        self.print_usage(sys.stderr)
        print('BLOCKED: ' + message, file=sys.stderr)
        sys.exit(1)

def main():
    parser = BlockingParser(description=__doc__)
    parser.add_argument('command', choices=['plan', 'run'])
    parser.add_argument('--spec', required=True, type=Path)
    parser.add_argument('--base')
    parser.add_argument('--report', type=Path)
    parser.add_argument('--resume', action='store_true', help='reuse matching local checkpoint; not trusted completion evidence')
    args = parser.parse_args()
    raw = args.spec.read_bytes()
    spec = validate(json.loads(raw))
    report = {'format': 2, 'base': args.base, 'spec': spec['id'], 'head': git('rev-parse', 'HEAD'), 'spec_sha256': hashlib.sha256(raw).hexdigest(), 'checks': plan(spec)}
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
    try:
        if args.base:
            report['base'] = git('rev-parse', '--verify', args.base + '^{commit}')
        checks = [item['check'] for item in report['checks']]
        if any('{base}' in cmd for c in checks for cmd in REGISTRY[c].commands) and not report['base']:
            raise ValueError('selected adapter requires --base')
        report['adapters'] = describe(checks)
        report['environment'] = environment_snapshot(checks)
        report['execution_fingerprint'] = identity(report, report['adapters'], report['environment'])
        with report_lock(args.report):
            if args.resume:
                report = resume(report, json.loads(args.report.read_text(encoding='utf-8')))
            code = run(report, report['base'], args.report)
    except (ValueError, OSError, KeyError, TypeError, subprocess.CalledProcessError, subprocess.TimeoutExpired) as exc:
        print('BLOCKED: ' + type(exc).__name__, file=sys.stderr)
        return 1
    print('Check group report only; not requirement-level evidence or approval:', args.report)
    return code

if __name__ == '__main__':
    sys.exit(main())
