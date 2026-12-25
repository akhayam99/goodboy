import { describe, expect, it } from 'vitest';
import type { PullRequestStateKind } from '@goodboy/types';
import type { BitbucketPullRequestState } from './client';
import { bitbucketPrStateKind } from '@goodboy/core/review-source';

const EXPECTED: ReadonlyArray<readonly [BitbucketPullRequestState, PullRequestStateKind]> = [
  ['OPEN', 'open'],
  ['MERGED', 'merged'],
  ['DECLINED', 'closed'],
  ['SUPERSEDED', 'closed'],
];

describe('bitbucketPrStateKind', () => {
  it.each(EXPECTED)('reads %s as %s', (state, kind) => {
    expect(bitbucketPrStateKind({ state })).toBe(kind);
  });

  it('reads a state it does not know as open', () => {
    const unknown: string = 'ARCHIVED';
    expect(bitbucketPrStateKind({ state: unknown as BitbucketPullRequestState })).toBe('open');
  });
});
