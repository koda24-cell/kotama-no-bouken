"""Read-only per-commit specification gate for strict task branches."""
import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path
sys.dont_write_bytecode = True
from harness import git, git_paths, need, nonempty, scoped, validate

def read_spec(commit, path):
    mode = git('ls-tree', commit, '--', path)
    need(mode.startswith(('100644 blob ', '100755 blob ')), 'spec must be a regular tracked file at ' + commit)
    raw = subprocess.check_output(['git', 'show', commit + ':' + path])
    return validate(json.loads(raw)), hashlib.sha256(raw).hexdigest()

def inspect_history(base, head='HEAD'):
    base = git('rev-parse', '--verify', base + '^{commit}')
    head = git('rev-parse', '--verify', head + '^{commit}')
    common = git('merge-base', base, head)
    commits = git('rev-list', '--reverse', '--topo-order', common + '..' + head).splitlines()
    need(commits, 'no task commits')
    need(len(commits) <= 200, 'task history exceeds 200 commits; split task for review')
    path = None
    previous = common
    revisions = []
    implementation_commits = []
    for index, commit in enumerate(commits):
        parents = git('rev-list', '--parents', '-n', '1', commit).split()[1:]
        need(parents == [previous], 'strict task history must be linear; create a clean rebased task branch for review')
        changed = git_paths('diff', '--no-renames', '--name-only', previous, commit)
        if index == 0:
            need(len(changed) == 1 and re.fullmatch(r'docs/specs/[a-z0-9][a-z0-9-]*/spec\.json', changed[0]), 'first commit must add exactly one new spec')
            path = changed[0]
            old = subprocess.run(['git', 'cat-file', '-e', common + ':' + path], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            need(old.returncode != 0, 'task spec must be new')
            spec, digest = read_spec(commit, path)
            revisions.append({'commit': commit, 'sha256': digest, 'kind': 'initial'})
        elif path in changed:
            need(changed == [path], 'spec revision must be a separate commit before implementation')
            candidate, digest = read_spec(commit, path)
            need(candidate['id'] == spec['id'] and candidate['domain'] == spec['domain'], 'spec ID/domain cannot change mid-task')
            need(nonempty(candidate.get('revision_reason')) and candidate.get('revision_reason') != spec.get('revision_reason'), 'spec revision requires a new revision_reason')
            revisions.append({'commit': commit, 'sha256': digest, 'kind': 'revision_requires_review'})
            spec = candidate
        else:
            outside = scoped(spec, changed, path)
            need(not outside, 'out of scope at ' + commit + ': ' + ', '.join(outside))
            if changed:
                implementation_commits.append(commit)
        previous = commit
    spec, digest = read_spec(head, path)
    outside = scoped(spec, git_paths('diff', '--no-renames', '--name-only', common, head), path)
    need(not outside, 'final diff outside current spec: ' + ', '.join(outside))
    return {'spec': spec['id'], 'spec_path': path, 'spec_sha256': digest, 'head': head, 'base': base, 'revisions': revisions, 'implementation_commits': implementation_commits, 'stage': 'implementation_pending' if not implementation_commits else 'ci_pending', 'approval': 'not_checked', 'merge_authorized': False}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', required=True)
    parser.add_argument('--head', default='HEAD')
    args = parser.parse_args()
    try:
        print(json.dumps(inspect_history(args.base, args.head), indent=2, ensure_ascii=False))
    except (ValueError, TypeError, OSError, subprocess.CalledProcessError) as exc:
        print('BLOCKED: ' + str(exc), file=sys.stderr)
        return 1
    return 0

if __name__ == '__main__':
    sys.exit(main())
