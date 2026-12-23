// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { commentRowResultOf } from './commentRowResultOf';
import type { RowFix } from './rowFix';

const FIXED: RowFix = { kind: 'fixed', sha: '90b1d57', commit: '90b1d57f1c4e', isReview: true };
const FAILED: RowFix = { kind: 'failed', sentence: 'The agent ended without a result' };

describe('commentRowResultOf', () => {
  it('says Fix ready on a fix that waits for you', () => {
    expect(
      commentRowResultOf({
        state: 'ready',
        resolveWord: 'to_review',
        fix: FIXED,
        isStopped: false,
        isPushing: false,
      }),
    ).toEqual({ kind: 'fixReady', state: 'fixReady', detail: 'Fixed in 90b1d57' });
  });

  it('says Applied, not pushed once you applied it', () => {
    expect(
      commentRowResultOf({
        state: 'accepted',
        resolveWord: 'applied',
        fix: { ...FIXED, isReview: false },
        isStopped: false,
        isPushing: false,
      }),
    ).toEqual({
      kind: 'applied',
      state: 'appliedNotPushed',
      detail: 'Fixed in 90b1d57, the next push sends it',
    });
  });

  it('leaves a fix that is being pushed to its Pushing word', () => {
    expect(
      commentRowResultOf({
        state: 'accepted',
        resolveWord: 'applied',
        fix: FIXED,
        isStopped: false,
        isPushing: true,
      }),
    ).toBeNull();
  });

  it('says Failed or Stopped with the reason', () => {
    expect(
      commentRowResultOf({
        state: 'failed',
        resolveWord: 'couldnt_fix',
        fix: FAILED,
        isStopped: false,
        isPushing: false,
      }),
    ).toEqual({ kind: 'failed', state: 'failed', detail: FAILED.sentence });
    expect(
      commentRowResultOf({
        state: 'failed',
        resolveWord: 'couldnt_fix',
        fix: { kind: 'failed', sentence: 'You stopped it' },
        isStopped: true,
        isPushing: false,
      }),
    ).toEqual({ kind: 'failed', state: 'stopped', detail: 'You stopped it' });
  });

  it('says nothing for a proposal with no commit, a changed comment or a pushed fix', () => {
    expect(
      commentRowResultOf({
        state: 'ready',
        resolveWord: 'to_review',
        fix: null,
        isStopped: false,
        isPushing: false,
      }),
    ).toBeNull();
    expect(
      commentRowResultOf({
        state: 'outdated',
        resolveWord: 'to_review',
        fix: FIXED,
        isStopped: false,
        isPushing: false,
      }),
    ).toBeNull();
    expect(
      commentRowResultOf({
        state: 'pushed',
        resolveWord: 'replied',
        fix: FIXED,
        isStopped: false,
        isPushing: false,
      }),
    ).toBeNull();
  });

  it('says Answered for an answer with no change', () => {
    expect(
      commentRowResultOf({
        state: 'ready',
        resolveWord: 'answered',
        fix: null,
        isStopped: false,
        isPushing: false,
        outcome: 'answer',
      }),
    ).toEqual({ kind: 'answered', state: 'answered', detail: null });
  });

  it('keeps Answered and Applied on a closed note, so the answer and the change open again', () => {
    expect(
      commentRowResultOf({
        state: 'pushed',
        resolveWord: 'done',
        fix: null,
        isStopped: false,
        isPushing: false,
        outcome: 'answer',
        isNote: true,
      }),
    ).toEqual({ kind: 'answered', state: 'answered', detail: null });
    expect(
      commentRowResultOf({
        state: 'pushed',
        resolveWord: 'done',
        fix: { ...FIXED, isReview: false, isInWorkingTree: true },
        isStopped: false,
        isPushing: false,
        outcome: 'fix',
        isNote: true,
      }),
    ).toEqual({ kind: 'applied', state: 'applied', detail: null });
  });

  it('says nothing on a host comment that was resolved with a reply', () => {
    expect(
      commentRowResultOf({
        state: 'resolved',
        resolveWord: 'done',
        fix: null,
        isStopped: false,
        isPushing: false,
        outcome: 'answer',
      }),
    ).toBeNull();
  });
});
