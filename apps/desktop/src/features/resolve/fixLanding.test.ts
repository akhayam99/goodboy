// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { commentRowResultOf } from './commentRowResultOf';
import { conversationSha } from './conversationAgentResult';
import { projectReviewComment, reviewCommentStateOf } from './reviewCommentState';
import { rowFixOf, type RowFix } from './rowFix';
import { rowFixLineOf } from './rowFixCopy';
import { queueRowAt } from './testing/queueRow';

const SHA = '90b1d57f1c4e8a2b6d03f5a79c1e4b8d2a6f0c35';
const REVIEW_FIX: RowFix = { kind: 'fixed', sha: '90b1d57', commit: SHA, isReview: true };

const approvedFix = ({
  originKind,
}: {
  readonly originKind: 'review_comment' | 'diff_comment';
}) => {
  const base = queueRowAt({ stage: 'approved' });
  const row = { ...base, thread: { ...base.thread, originKind, commitShas: [SHA] } };
  const state = reviewCommentStateOf({ row });
  return { row, fix: rowFixOf({ state, row, projection: projectReviewComment({ state, row }) }) };
};

describe('a fix that waits because the branch moved', () => {
  it('says so in the first person and offers one action to apply it again', () => {
    expect(
      commentRowResultOf({
        state: 'ready',
        resolveWord: 'to_review',
        fix: REVIEW_FIX,
        isStopped: false,
        isPushing: false,
        isNotApplied: true,
      }),
    ).toEqual({
      state: 'fixReady',
      detail:
        "I made this fix but couldn't apply it because the branch moved. Apply again tries it on the branch as it is now",
      action: 'applyAgain',
    });
  });

  it('says lines or files of yours changed when the branch head did not move', () => {
    expect(
      commentRowResultOf({
        state: 'ready',
        resolveWord: 'to_review',
        fix: REVIEW_FIX,
        isStopped: false,
        isPushing: false,
        isNotApplied: true,
        isChangedByYou: true,
      })?.detail,
    ).toBe(
      "I made this fix but couldn't apply it because lines or files of yours changed since. Apply again tries it on them as they are now",
    );
  });

  it('keeps the normal review line when the fix was never blocked', () => {
    expect(
      commentRowResultOf({
        state: 'ready',
        resolveWord: 'to_review',
        fix: REVIEW_FIX,
        isStopped: false,
        isPushing: false,
      }),
    ).toEqual({ state: 'fixReady', detail: 'Fixed in 90b1d57', action: 'reviewApply' });
  });
});

describe('a fix applied to the owner working tree', () => {
  it('never names a commit, because none of the branch holds it', () => {
    const { fix } = approvedFix({ originKind: 'diff_comment' });
    expect(fix).toMatchObject({ kind: 'fixed', isInWorkingTree: true });
    expect(rowFixLineOf({ fix: fix ?? REVIEW_FIX })).toBe(
      'Applied to your working tree, not committed yet',
    );
    expect(
      commentRowResultOf({
        state: 'accepted',
        resolveWord: 'ready',
        fix,
        isStopped: false,
        isPushing: false,
      })?.detail,
    ).toBe('Applied to your working tree, not committed yet');
  });

  it('gives a note no sha in the sent line, and a comment its commit', () => {
    expect(conversationSha({ row: approvedFix({ originKind: 'diff_comment' }).row })).toBeNull();
    expect(conversationSha({ row: approvedFix({ originKind: 'review_comment' }).row })).toBe(SHA);
  });

  it('says the same for a pull request comment of a run that landed in the working tree', () => {
    const base = queueRowAt({ stage: 'approved' });
    const row = { ...base, thread: { ...base.thread, commitShas: [SHA] } };
    const state = reviewCommentStateOf({ row });
    const projection = projectReviewComment({ state, row });

    const fix = rowFixOf({ state, row, projection, isInWorkingTreeRun: true });

    expect(fix).toMatchObject({ kind: 'fixed', isInWorkingTree: true });
    expect(rowFixLineOf({ fix: fix ?? REVIEW_FIX })).toBe(
      'Applied to your working tree, not committed yet',
    );
    expect(conversationSha({ row, isInWorkingTree: true })).toBeNull();
  });

  it('still names the commit of a comment fix that landed on the branch', () => {
    const { fix } = approvedFix({ originKind: 'review_comment' });
    expect(fix).toEqual({ kind: 'fixed', sha: '90b1d57', commit: SHA, isReview: false });
    expect(rowFixLineOf({ fix: fix ?? REVIEW_FIX })).toBe('Fixed in 90b1d57');
  });
});
