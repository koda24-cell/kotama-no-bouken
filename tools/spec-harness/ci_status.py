"""Read official GitHub PR/run/job status; never authorize a merge or human approval."""
import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

WORKFLOWS = {
    'harness-tests': ('.github/workflows/spec-harness.yml', 'spec-gate', ('Validate specification and scope', 'Unit tests', 'Record actual step outcomes', 'Upload execution record')),
    'changed-file-qa': ('.github/workflows/lightweight-qa.yml', 'qa', ('Check changed files',)),
    'browser-smoke': ('.github/workflows/lightweight-qa.yml', 'qa', ('Real desktop click and mobile tap smoke',)),
}

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

class GitHub:
    def __init__(self, repo):
        if not re.fullmatch(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+', repo) or any(x in ('.', '..') for x in repo.split('/')):
            raise ValueError('invalid repository')
        self.repo = repo
        self.opener = urllib.request.build_opener(NoRedirect())
    def get(self, path, query=None):
        url = 'https://api.github.com/repos/' + self.repo + '/' + path
        if query:
            url += '?' + urllib.parse.urlencode(query)
        headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'spec-harness-ci-status', 'X-GitHub-Api-Version': '2022-11-28'}
        token = os.environ.get('GH_TOKEN') or os.environ.get('GITHUB_TOKEN')
        if token:
            headers['Authorization'] = 'Bearer ' + token
        with self.opener.open(urllib.request.Request(url, headers=headers), timeout=15) as response:
            data = response.read(8_000_001)
        if len(data) > 8_000_000:
            raise ValueError('response limit exceeded')
        return json.loads(data)

def same_repo(obj, repo):
    return isinstance(obj, dict) and str(obj.get('full_name', '')).lower() == repo.lower()

def binding(run, pr, repo, path):
    if (run.get('path', '').split('@')[0] != path or run.get('event') != 'pull_request' or
        run.get('head_sha') != pr['head']['sha'] or run.get('head_branch') != pr['head']['ref'] or
        not same_repo(run.get('repository'), repo) or not same_repo(run.get('head_repository'), repo)):
        return 'mismatch'
    associations = run.get('pull_requests')
    if not associations:
        return 'head_only'
    for assoc in associations:
        if assoc.get('number') == pr['number']:
            if assoc.get('head', {}).get('sha') == pr['head']['sha'] and assoc.get('base', {}).get('sha') == pr['base']['sha']:
                return 'exact'
            return 'stale_base_or_head'
    return 'different_pr'

def check_group(run, jobs, pr, repo, group):
    path, job_name, steps = WORKFLOWS[group]
    result = {'check': group, 'status': 'not_checked'}
    if run is None:
        return result
    result['run_id'] = run['id']
    result['binding'] = binding(run, pr, repo, path)
    if result['binding'] not in ('exact', 'head_only'):
        result['status'] = 'blocked'
        return result
    if run.get('status') != 'completed':
        result['status'] = 'pending'
        return result
    if run.get('conclusion') != 'success':
        result['status'] = 'failed'
        return result
    found = [j for j in jobs if j.get('name') == job_name]
    if len(found) != 1:
        return result
    job = found[0]
    if job.get('conclusion') != 'success' or job.get('run_id') != run['id'] or job.get('run_attempt') != run.get('run_attempt'):
        return result
    actual = {s.get('name'): s.get('conclusion') for s in job.get('steps', [])}
    result['steps'] = {s: actual.get(s, 'not_checked') for s in steps}
    if all(actual.get(s) == 'success' for s in steps):
        result['status'] = 'verified_ci' if result['binding'] == 'exact' else 'head_verified_only'
    return result

def next_stage(results):
    states = {x['status'] for x in results}
    if states & {'failed', 'blocked'}:
        return 'repair_or_investigate'
    if states & {'pending', 'not_checked'}:
        return 'verification_pending'
    if 'head_verified_only' in states:
        return 'review_pr_binding'
    return 'review_requirements_and_approval'

def collect(api, number, groups):
    pr = api.get('pulls/' + str(number))
    if pr.get('number') != number or pr.get('state') != 'open' or not same_repo(pr['base'].get('repo'), api.repo) or not same_repo(pr['head'].get('repo'), api.repo):
        raise ValueError('expected an open same-repository PR')
    sha = pr['head']['sha']
    if not re.fullmatch(r'[0-9a-f]{40}', sha):
        raise ValueError('invalid head SHA')
    listing = api.get('actions/runs', {'head_sha': sha, 'event': 'pull_request', 'per_page': 100})
    if listing.get('total_count', 0) > 100:
        raise ValueError('too many runs; narrow task')
    runs = listing['workflow_runs']
    results = []
    cache = {}
    for group in groups:
        if group not in WORKFLOWS:
            results.append({'check': group, 'status': 'not_checked', 'reason': 'external domain or human review'})
            continue
        path = WORKFLOWS[group][0]
        if path not in cache:
            candidates = [x for x in runs if x.get('path', '').split('@')[0] == path and x.get('head_sha') == sha and x.get('head_branch') == pr['head']['ref']]
            candidate = max(candidates, key=lambda x: (x.get('run_number', 0), x.get('run_attempt', 0), x['id']), default=None)
            if candidate:
                run = api.get('actions/runs/' + str(int(candidate['id'])))
                jobs = []
                if binding(run, pr, api.repo, path) in ('exact', 'head_only') and run.get('status') == 'completed' and run.get('conclusion') == 'success':
                    payload = api.get('actions/runs/' + str(int(run['id'])) + '/attempts/' + str(int(run['run_attempt'])) + '/jobs', {'per_page': 100})
                    if payload.get('total_count', 0) > 100:
                        raise ValueError('too many jobs')
                    jobs = payload['jobs']
                cache[path] = (run, jobs)
            else:
                cache[path] = (None, [])
        results.append(check_group(*cache[path], pr, api.repo, group))
    latest = api.get('pulls/' + str(number))
    if latest.get('state') != 'open' or latest['head']['sha'] != sha or latest['base']['sha'] != pr['base']['sha']:
        raise ValueError('PR moved during verification; rerun')
    return {'repository': api.repo, 'pr': number, 'head': sha, 'base': pr['base']['sha'], 'groups': results, 'stage': next_stage(results), 'approval': 'not_checked', 'merge_authorized': False}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo', required=True)
    p.add_argument('--pr', type=int, required=True)
    p.add_argument('--checks', nargs='+', choices=tuple(WORKFLOWS) + ('domain-qa', 'human-review'), required=True)
    args = p.parse_args()
    try:
        if args.pr <= 0:
            raise ValueError('invalid PR number')
        report = collect(GitHub(args.repo), args.pr, list(dict.fromkeys(args.checks)))
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report['stage'] == 'review_requirements_and_approval' else 2
    except (ValueError, OSError, KeyError, TypeError, urllib.error.URLError) as exc:
        print(json.dumps({'stage': 'blocked', 'error_type': type(exc).__name__, 'merge_authorized': False}))
        return 1

if __name__ == '__main__':
    sys.exit(main())
