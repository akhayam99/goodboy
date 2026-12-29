import { describe, expect, it, vi } from 'vitest';
import type { GhRunner } from '../gh';
import { searchIssues } from '../searchIssues';

const runnerOf = (items: ReadonlyArray<unknown>) => {
  const run = vi.fn<GhRunner['run']>(async () => ({
    stdout: JSON.stringify({ items }),
    stderr: '',
    exitCode: 0,
  }));
  return { run };
};

describe('searchIssues', () => {
  it('asks one repository for the words, read only', async () => {
    const runner = runnerOf([
      {
        number: 57,
        title: 'The card jumps',
        body: null,
        html_url: 'https://github.com/northwind/payments-api/issues/57',
        state: 'open',
        labels: [{ name: 'ui' }],
        user: { login: 'robin' },
        updated_at: '2026-12-15T09:00:00Z',
      },
    ]);

    const issues = await searchIssues({
      runner,
      repoSlug: 'northwind/payments-api',
      words: 'payout card',
      state: 'open',
      isMine: false,
    });

    expect(runner.run.mock.calls[0]?.[0]).toEqual([
      'api',
      '-X',
      'GET',
      'search/issues',
      '-f',
      'q=payout card repo:northwind/payments-api is:issue state:open',
      '-f',
      'sort=updated',
      '-f',
      'per_page=25',
    ]);
    expect(issues).toEqual([
      {
        number: 57,
        title: 'The card jumps',
        body: '',
        url: 'https://github.com/northwind/payments-api/issues/57',
        state: 'open',
        labels: ['ui'],
        updatedAt: '2026-12-15T09:00:00Z',
        author: 'robin',
      },
    ]);
  });

  it('lets no qualifier in with the words', async () => {
    const runner = runnerOf([]);

    await searchIssues({
      runner,
      repoSlug: 'northwind/payments-api',
      words: 'card repo:acme/ledger-core "x"',
      state: 'all',
      isMine: true,
    });

    expect(runner.run.mock.calls[0]?.[0]).toContain(
      'q=card repo acme ledger core x repo:northwind/payments-api is:issue assignee:@me',
    );
  });
});
