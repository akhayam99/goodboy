// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PrDetail } from '@goodboy/types';
import { commentsReadOf } from './commentsReadOf';

const DETAIL: PrDetail = {
  prNumber: 318,
  reviews: [],
  comments: [],
  checks: [],
  reviewRequests: [],
};

const GITHUB = { detail: DETAIL, detailError: null, failedAt: null };

describe('commentsReadOf', () => {
  it('waits for the queue of comments, then for the comments of the host', () => {
    expect(commentsReadOf({ threads: undefined, host: 'github', github: GITHUB })).toBe('reading');
    expect(
      commentsReadOf({ threads: [], host: 'github', github: { ...GITHUB, detail: null } }),
    ).toBe('reading');
    expect(commentsReadOf({ threads: [], host: 'github', github: GITHUB })).toBe('read');
  });

  it('says failed, never read, when the host refused', () => {
    expect(
      commentsReadOf({
        threads: [],
        host: 'github',
        github: { ...GITHUB, detail: null, detailError: 'HTTP 502' },
      }),
    ).toBe('failed');
  });

  it('reads the queue alone on GitLab and Bitbucket', () => {
    expect(commentsReadOf({ threads: [], host: 'gitlab', github: null })).toBe('read');
    expect(commentsReadOf({ threads: undefined, host: 'bitbucket', github: null })).toBe('reading');
  });
});
