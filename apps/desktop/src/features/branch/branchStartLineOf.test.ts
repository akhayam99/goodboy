import { describe, expect, it } from 'vitest';
import type { GitDistance } from '@goodboy/types';
import { branchNextStepOf } from './branchNextStepOf';
import { branchStartLineOf } from './branchStartLineOf';

type UpstreamParams = {
  readonly upstream: GitDistance;
};

const lineOf = ({ upstream }: UpstreamParams) =>
  branchStartLineOf({
    step: branchNextStepOf({
      status: {
        mainDistance: { kind: 'known', ahead: 3, behind: 0 },
        upstreamDistance: upstream,
        inProgress: null,
      },
      hasConflictStop: false,
    }),
    localCheck: null,
    now: 0,
  });

describe('branchStartLineOf', () => {
  it('does not say up to date while origin has newer commits', () => {
    expect(lineOf({ upstream: { kind: 'known', ahead: 0, behind: 2 } }).word).toBe(
      '2 commits only on origin',
    );
  });
  it('counts commits ahead of origin instead of commits ahead of main', () => {
    expect(lineOf({ upstream: { kind: 'known', ahead: 2, behind: 0 } })).toEqual({
      word: '2 commits, only on this Mac',
      tone: 'neutral',
      check: null,
    });
  });
  it('reads Up to date with origin when nothing remains to push', () => {
    expect(lineOf({ upstream: { kind: 'known', ahead: 0, behind: 0 } })).toMatchObject({
      word: 'Up to date with origin',
      tone: 'neutral',
    });
  });

  it('says what waits here after a squash, with no git word for the old copy online', () => {
    expect(lineOf({ upstream: { kind: 'known', ahead: 2, behind: 1 } })).toMatchObject({
      word: '2 commits, only on this Mac',
      tone: 'neutral',
    });
  });

  it('counts every commit of a branch with no remote copy', () => {
    expect(lineOf({ upstream: { kind: 'unknown', reason: 'no-upstream' } }).word).toBe(
      '3 commits, only on this Mac',
    );
  });

  it('keeps a decline beside commits not pushed, never a pass that does not cover them', () => {
    const step = branchNextStepOf({
      status: {
        mainDistance: { kind: 'known', ahead: 3, behind: 0 },
        upstreamDistance: { kind: 'known', ahead: 3, behind: 0 },
        inProgress: null,
      },
      hasConflictStop: false,
    });
    const declined = branchStartLineOf({
      step,
      localCheck: { outcome: 'declined', at: 0, message: null },
      now: 0,
    });
    expect(declined.check).toMatchObject({ tone: 'danger' });
    expect(declined.check?.word).toContain('Pre-push hook declined');
    const passed = branchStartLineOf({
      step,
      localCheck: { outcome: 'passed', at: 0, message: null },
      now: 0,
    });
    expect(passed.check).toBeNull();
  });
});
