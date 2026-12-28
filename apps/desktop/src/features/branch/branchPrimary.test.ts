// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { branchActionsOf } from './branchPrimary';
import { NO_COMMENT_FACTS } from './branchStepOf';

type ApplyParams = {
  readonly fixWait: string | null;
};

const applyStepOf = ({ fixWait }: ApplyParams) =>
  branchActionsOf({
    diff: [],
    pullRequest: [],
    session: [],
    review: {
      accepted: 0,
      replies: 0,
      failed: 0,
      isPushing: false,
      push: { state: 'idle', count: 0 },
    },
    comments: { ...NO_COMMENT_FACTS, waitingFixes: 2 },
    checks: { isFailing: false, isAwaitingRun: false, chain: 'none' },
    checkNote: null,
    hasPullRequest: true,
    state: 'open',
    nextStep: null,
    hasConflicts: false,
    hasOpenRebaseStop: false,
    mergeLabel: 'Merge',
    fixWait,
  }).byStep.get('apply');

describe('Apply in the branch header', () => {
  it('waits with the reason while an agent works in the folder', () => {
    const fixWait = 'Available when Fix the push finishes.';

    expect(applyStepOf({ fixWait })).toMatchObject({
      actionId: 'step.apply',
      blockedReason: fixWait,
    });
  });

  it('can be pressed when the folder is free', () => {
    expect(applyStepOf({ fixWait: null })?.blockedReason).toBeNull();
  });
});
