import { describe, expect, it } from 'vitest';
import type { GhResult, GhRunner } from '../gh';
import { isPullRequestGone } from '../isPullRequestGone';
import { lookupPullRequest } from '../resolver';

const runnerOf = (result: GhResult): GhRunner => ({ run: async () => result });

const CLOSED = {
  number: 9966,
  title: 'Reconcile the ledger export',
  url: 'https://github.com/acme/ledger-core/pull/9966',
  state: 'CLOSED',
  isDraft: true,
  mergeable: 'UNKNOWN',
  baseRefName: 'main',
  headRefName: 'mq/ledger-export',
  reviewDecision: null,
  statusCheckRollup: null,
  updatedAt: '2026-09-30T10:00:00Z',
  body: null,
  autoMergeRequest: null,
  headRefOid: 'abc123',
  mergedAt: null,
};

const lookup = ({ result }: { readonly result: GhResult }) =>
  lookupPullRequest({ runner: runnerOf(result), repo: 'acme/ledger-core', number: 9966 });

describe('isPullRequestGone', () => {
  it.each([
    'GraphQL: Could not resolve to a PullRequest with the number of 9966. (repository.pullRequest)',
    'no pull requests found',
    'Pull request not found',
  ])('reads %s as a request the host does not have', (stderr) => {
    expect(isPullRequestGone({ stderr })).toBe(true);
  });

  it.each([
    'dial tcp: lookup api.github.com: no such host',
    'error connecting to api.github.com',
    'gh: API rate limit exceeded for user ID 12345. (HTTP 403)',
    'HTTP 401: Bad credentials',
    'something else broke',
  ])('never reads %s as a missing request', (stderr) => {
    expect(isPullRequestGone({ stderr })).toBe(false);
  });
});

describe('lookupPullRequest', () => {
  it('answers the state the host reports for a closed request', async () => {
    const found = await lookup({
      result: { stdout: JSON.stringify(CLOSED), stderr: '', exitCode: 0 },
    });

    expect(found).toMatchObject({ kind: 'found', pr: { number: 9966, state: 'closed' } });
  });

  it('answers the merged state the host reports', async () => {
    const found = await lookup({
      result: {
        stdout: JSON.stringify({ ...CLOSED, state: 'MERGED', mergedAt: '2026-09-30T10:00:00Z' }),
        stderr: '',
        exitCode: 0,
      },
    });

    expect(found).toMatchObject({ kind: 'found', pr: { state: 'merged' } });
  });

  it('answers gone when the host cannot resolve the number', async () => {
    const gone = await lookup({
      result: {
        stdout: '',
        stderr: 'GraphQL: Could not resolve to a PullRequest with the number of 9966.',
        exitCode: 1,
      },
    });

    expect(gone).toEqual({ kind: 'gone' });
  });

  it.each([
    ['a network failure', 'dial tcp: lookup api.github.com: no such host'],
    ['a rate limit', 'gh: API rate limit exceeded for user ID 12345. (HTTP 403)'],
    ['bad credentials', 'HTTP 401: Bad credentials'],
  ])('throws on %s so the caller keeps what it knew', async (_name, stderr) => {
    await expect(lookup({ result: { stdout: '', stderr, exitCode: 1 } })).rejects.toThrow();
  });
});
