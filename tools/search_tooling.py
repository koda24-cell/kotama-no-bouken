"""Search tooling records without sending the full ledger to an agent."""
import argparse
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ('SHARED_TOOLING_UPDATES.md', 'SHARED_TOOLING_HISTORY_20261202.md')


def normalize(text):
    return unicodedata.normalize('NFKC', text).casefold()


def records(lines):
    starts = []
    fenced = False
    for i, line in enumerate(lines):
        if line.startswith('```'):
            fenced = not fenced
        if fenced:
            continue
        if re.match(r'^#{2,6} +\S', line):
            starts.append((i, line.lstrip('# ').strip(), False))
        elif line.startswith('| ') and not re.match(r'^\| (?:---|名称・技術 )', line):
            starts.append((i, line.split('|')[1].strip(), True))
    for n, (i, title, table) in enumerate(starts):
        end = i + 1 if table else (starts[n + 1][0] if n + 1 < len(starts) else len(lines))
        yield i + 1, end, title, '\n'.join(lines[i:end]).rstrip()


def search(root, terms):
    terms = [normalize(t) for t in terms]
    matches = []
    for order, name in enumerate(SOURCES):
        path = root / 'docs' / '3d' / name
        for start, end, title, body in records(path.read_text(encoding='utf-8').splitlines()):
            if all(t in normalize(body) for t in terms):
                score = sum(t in normalize(title) for t in terms)
                matches.append((-score, order, start, end, title, body, name))
    return sorted(matches)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('terms', nargs='+', help='all terms must match (case insensitive)')
    parser.add_argument('--limit', type=int, default=5)
    parser.add_argument('--details', action='store_true', help='include original matched record text')
    args = parser.parse_args()
    if not 1 <= args.limit <= 20 or any(not t.strip() for t in args.terms):
        parser.error('limit must be 1–20 and terms must not be empty')
    hits = search(ROOT, args.terms)
    print(f'{len(hits)} matches; showing {min(len(hits), args.limit)}. Evidence may be historical; verify current status.')
    for _, _, start, end, title, body, name in hits[:args.limit]:
        print(f'docs/3d/{name}:{start}-{end}  {title}')
        if args.details:
            print(body)


if __name__ == '__main__':
    main()
