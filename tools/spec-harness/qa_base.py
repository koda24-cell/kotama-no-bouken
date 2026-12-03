"""Resolve the actual checked-out QA comparison base, without fetching or guessing."""
import os
import re
import subprocess
import sys

def choose_base(parents, event_head=None):
    if event_head:
        if len(parents) != 2 or parents[1] != event_head:
            raise ValueError('PR checkout is not a merge of the expected head')
    elif not parents:
        raise ValueError('manual QA requires a parent commit')
    base = parents[0]
    if not re.fullmatch(r'[0-9a-f]{40}', base):
        raise ValueError('invalid comparison SHA')
    return base

def main():
    try:
        parents = subprocess.check_output(['git', 'rev-list', '--parents', '-n', '1', 'HEAD'], text=True).strip().split()[1:]
        event = os.environ.get('GITHUB_EVENT_NAME')
        event_head = os.environ.get('EVENT_HEAD', '')
        event_base = os.environ.get('EVENT_BASE', '')
        if event == 'pull_request' and not re.fullmatch(r'[0-9a-f]{40}', event_head):
            raise ValueError('missing or invalid PR head SHA')
        base = choose_base(parents, event_head if event == 'pull_request' else None)
        subprocess.run(['git', 'cat-file', '-e', base + '^{commit}'], check=True)
        if event == 'pull_request' and base != event_base:
            print('QA checkout base differs from event base; using actual merge parent: ' + base + ' (event base: ' + event_base + ')', file=sys.stderr)
        print('base=' + base)
        return 0
    except (ValueError, OSError, subprocess.CalledProcessError) as exc:
        print('BLOCKED: ' + str(exc), file=sys.stderr)
        return 1

if __name__ == '__main__':
    sys.exit(main())
