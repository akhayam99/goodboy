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

  it('says the checks run while they are pending', () => {
    expect(pullRequestWordOf({ pr: prOf({ checks: 'pending' }) })).toBe('Checks run');
  });

  it('says the checks failed', () => {
    expect(pullRequestWordOf({ pr: prOf({ checks: 'failure' }) })).toBe('Checks failed');
  });

  it('says Ready to merge once the review is approved', () => {
    expect(pullRequestWordOf({ pr: prOf({ reviewDecision: 'approved' }) })).toBe('Ready to merge');
  });

  it('says In merge queue for a queued request', () => {
    expect(pullRequestWordOf({ pr: prOf({ state: 'queued' }) })).toBe('In merge queue');
  });

  it('says who it waits for when a review is required', () => {
    expect(pullRequestWordOf({ pr: prOf({ reviewDecision: 'review_required' }) })).toBe(
      'Waits for a review',
    );
  });
});
