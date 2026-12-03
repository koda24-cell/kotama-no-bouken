"""Optional pre-commit entrypoint; checks the staged index, not working files."""
import argparse
import json
import re
import subprocess
import sys
from harness import git, git_paths, need, scoped, validate

def check(base):
    branch = git('branch', '--show-current')
    if not branch.startswith('spec/'):
        print('LEGACY: staged spec gate skipped')
        return
    common = git('merge-base', base, 'HEAD')
    paths = git_paths('diff', '--cached', '--no-renames', '--name-only', common)
    specs = [p for p in paths if re.fullmatch(r'docs/specs/[^/]+/spec\.json', p)]
    need(len(specs) == 1, 'stage exactly one task spec')
    path = specs[0]
    mode = git('ls-files', '--stage', '--', path)
    need(mode.startswith(('100644 ', '100755 ')), 'spec must be a staged regular file')
    spec = validate(json.loads(subprocess.check_output(['git', 'show', ':' + path])))
    if git('rev-parse', 'HEAD') == common:
        need(paths == [path], 'first commit must stage only the spec')
        exists = subprocess.run(['git', 'cat-file', '-e', common + ':' + path], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        need(exists.returncode != 0, 'strict task needs a new spec path')
    outside = scoped(spec, paths, path)
    need(not outside, 'staged changes outside scope: ' + ', '.join(outside))
    print('PASS staged spec scope (not a completion or approval verdict)')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='development')
    args = parser.parse_args()
    try:
        check(args.base)
    except (ValueError, OSError, subprocess.CalledProcessError, TypeError) as exc:
        print('BLOCKED: ' + str(exc), file=sys.stderr)
        sys.exit(1)
