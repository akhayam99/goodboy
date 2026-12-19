// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PullRequestState } from '@goodboy/types';
import { pullRequestWordOf } from './pullRequestWordOf';

const prOf = (overrides: Partial<PullRequestState>): PullRequestState => ({
  number: 1,
  title: 'Speed up the payout export',
  url: 'https://example.com/harborline/pull/1',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'hb/payout-export',
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: '2026-12-19T10:00:00.000Z',
  ...overrides,
});

describe('pullRequestWordOf', () => {
  it('says Draft for a draft', () => {
    expect(pullRequestWordOf({ pr: prOf({ isDraft: true }) })).toBe('Draft');
  });

  it('says Checks running while checks are pending', () => {
    expect(pullRequestWordOf({ pr: prOf({ checks: 'pending' }) })).toBe('Checks running');
  });

  it('says Checks failing when checks failed', () => {
    expect(pullRequestWordOf({ pr: prOf({ checks: 'failure' }) })).toBe('Checks failing');
  });

  it('says Approved once the review is approved', () => {
    expect(pullRequestWordOf({ pr: prOf({ reviewDecision: 'approved' }) })).toBe('Approved');
  });

  it('says In the merge queue for a queued request', () => {
    expect(pullRequestWordOf({ pr: prOf({ state: 'queued' }) })).toBe('In the merge queue');
  });

  it('says In review otherwise', () => {
    expect(pullRequestWordOf({ pr: prOf({}) })).toBe('In review');
  });
});
