// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { branchActionsOf, type BranchReviewCounts } from './branchPrimary';
import { NO_COMMENT_FACTS } from './branchStepOf';

type ActionsParams = Partial<Parameters<typeof branchActionsOf>[0]>;

const WAIT = 'Available when Fix the push finishes.';

const NO_REVIEW: BranchReviewCounts = {
  accepted: 0,
  replies: 0,
  failed: 0,
  isPushing: false,
  push: { state: 'idle', count: 0 },
};

const actionsOf = ({ ...patch }: ActionsParams) =>
  branchActionsOf({
    diff: [],
    pullRequest: [],
    session: [],
    review: NO_REVIEW,
    comments: NO_COMMENT_FACTS,
    checks: { isFailing: false, isAwaitingRun: false, chain: 'none' },
    checkNote: null,
    hasPullRequest: true,
    state: 'open',
    nextStep: null,
    hasConflicts: false,
    hasOpenRebaseStop: false,
    mergeLabel: 'Merge',
    ...patch,
  });

type ApplyParams = {
  readonly fixWait: string | null;
};

const applyStepOf = ({ fixWait }: ApplyParams) =>
  actionsOf({ comments: { ...NO_COMMENT_FACTS, waitingFixes: 2 }, fixWait }).byStep.get('apply');

describe('Apply in the branch header', () => {
  it('waits with the reason while an agent works in the folder', () => {
    expect(applyStepOf({ fixWait: WAIT })).toMatchObject({
      actionId: 'step.apply',
      blockedReason: WAIT,
    });
  });

  it('can be pressed when the folder is free', () => {
    expect(applyStepOf({ fixWait: null })?.blockedReason).toBeNull();
  });
});

const PUSHES: ReadonlyArray<{
  readonly step: 'push' | 'retryPush' | 'pushCheckFix';
  readonly label: string;
  readonly facts: ActionsParams;
}> = [
  {
    step: 'push',
    label: 'Push 2 commits',
    facts: { review: { ...NO_REVIEW, accepted: 2, push: { state: 'idle', count: 2 } } },
  },
  { step: 'retryPush', label: 'Retry push', facts: { review: { ...NO_REVIEW, failed: 1 } } },
  {
    step: 'pushCheckFix',
    label: 'Push fix',
    facts: { checks: { isFailing: true, isAwaitingRun: false, chain: 'fixed-local' } },
  },
];

describe.each(PUSHES)('$label in the branch header', ({ step, label, facts }) => {
  it('stays in view and waits with the reason while an agent works in the folder', () => {
    const actions = actionsOf({ ...facts, folderWait: WAIT });

    expect(actions.primary).toBeNull();
    expect(actions.secondary).toMatchObject({ label, blockedReason: WAIT });
    expect(actions.byStep.get(step)).toMatchObject({ label, blockedReason: WAIT });
  });

  it('can be pressed when the folder is free', () => {
    expect(actionsOf(facts).primary).toMatchObject({ label, blockedReason: null });
  });
});

describe('what never waits for the folder in the branch header', () => {
  it('closes an open push panel', () => {
    const review: BranchReviewCounts = {
      ...NO_REVIEW,
      accepted: 1,
      push: { state: 'open', count: 1 },
    };

    expect(actionsOf({ review, folderWait: WAIT }).primary).toMatchObject({
      isExpanded: true,
      blockedReason: null,
    });
  });

  it('publishes replies whose commits are already online', () => {
    const review: BranchReviewCounts = { ...NO_REVIEW, replies: 2 };

    expect(actionsOf({ review, folderWait: WAIT }).primary).toMatchObject({
      label: 'Publish 2 replies',
      blockedReason: null,
    });
  });
});
