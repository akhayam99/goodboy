import { describe, expect, it } from 'vitest';
import type { PullRequestState } from '@goodboy/types';
import { pullRequestLineOf } from './pullRequestLineOf';

const PR: PullRequestState = {
  number: 318,
  title: 'Stop retried webhooks posting a second credit',
  url: 'https://github.com/harborline/payments-api/pull/318',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'hl/fix-duplicate-credit',
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: '2026-10-17T09:00:00.000Z',
  author: { login: 'nadia-p', avatarUrl: null },
};

describe('pullRequestLineOf', () => {
  it('says the number, the state and the base', () => {
    expect(pullRequestLineOf({ pr: PR, host: 'github' })).toBe('#318 · Open · into main');
  });

  it('says Draft for a draft and Merged once it is merged', () => {
    expect(pullRequestLineOf({ pr: { ...PR, isDraft: true }, host: 'github' })).toBe(
      '#318 · Draft · into main',
    );
    expect(pullRequestLineOf({ pr: { ...PR, state: 'merged' }, host: 'github' })).toBe(
      '#318 · Merged · into main',
    );
  });

  it('writes the number the way each host does', () => {
    expect(pullRequestLineOf({ pr: PR, host: 'gitlab' })).toBe('MR !318 · Open · into main');
  });

  it('leaves the base out while the host has not said it', () => {
    expect(pullRequestLineOf({ pr: { ...PR, baseBranch: '' }, host: 'github' })).toBe(
      '#318 · Open',
    );
  });
});
