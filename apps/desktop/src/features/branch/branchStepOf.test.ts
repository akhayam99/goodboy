// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  NO_CLOSING_FACTS,
  NO_COMMENT_FACTS,
  branchStepsOf,
  type BranchCheckFacts,
  type BranchClosingFacts,
  type BranchCommentFacts,
  type BranchLifecycleStep,
  type BranchPushFacts,
} from './branchStepOf';

type StepParams = Parameters<typeof branchStepsOf>[0];

const branchStepOf = ({ ...facts }: StepParams) => branchStepsOf(facts)[0] ?? null;

const NO_PUSH: BranchPushFacts = { isInFlight: false, failed: 0, canPush: false, replies: 0 };

const NO_CHECK_FACTS: BranchCheckFacts = { isFailing: false, isAwaitingRun: false, chain: 'none' };

type RowParams = {
  readonly state?: Parameters<typeof branchStepOf>[0]['state'];
  readonly lifecycle?: BranchLifecycleStep;
  readonly hasConflicts?: boolean;
  readonly comments?: Partial<BranchCommentFacts>;
  readonly checks?: Partial<BranchCheckFacts>;
  readonly push?: Partial<BranchPushFacts>;
  readonly closing?: Partial<BranchClosingFacts>;
};

const stepOf = ({
  state = 'open',
  lifecycle = null,
  hasConflicts = false,
  comments = {},
  checks = {},
  push = {},
  closing = {},
}: RowParams) =>
  branchStepOf({
    state,
    lifecycle,
    hasConflicts,
    comments: { ...NO_COMMENT_FACTS, ...comments },
    checks: { ...NO_CHECK_FACTS, ...checks },
    push: { ...NO_PUSH, ...push },
    closing: { ...NO_CLOSING_FACTS, ...closing },
  });

const EVERYTHING: RowParams = {
  lifecycle: 'merge',
  comments: { questionThreadId: 'thread-ledger', waitingFixes: 7, fixable: 4 },
  checks: { isFailing: true, chain: 'proposal' },
  push: { failed: 1, canPush: true, replies: 2 },
};

describe('branchStepOf walks the order table, one row per step', () => {
  it.each([
    { order: 1, name: 'a fix asks you something', row: EVERYTHING, step: 'answer' },
    {
      order: 2,
      name: 'fixes ready',
      row: { ...EVERYTHING, comments: { ...EVERYTHING.comments, questionThreadId: null } },
      step: 'apply',
    },
    {
      order: 2,
      name: 'a push failed',
      row: {
        ...EVERYTHING,
        comments: { fixable: 4 },
      },
      step: 'retryPush',
    },
    {
      order: 3,
      name: 'comments to fix',
      row: { ...EVERYTHING, comments: { fixable: 4 }, push: { canPush: true, replies: 2 } },
      step: 'fixComments',
    },
    {
      order: 4,
      name: 'work not pushed',
      row: { ...EVERYTHING, comments: {}, push: { canPush: true, replies: 2 } },
      step: 'push',
    },
    {
      order: 4,
      name: 'replies not published',
      row: { ...EVERYTHING, comments: {}, push: { replies: 2 } },
      step: 'publish',
    },
    {
      order: 5,
      name: 'a check fix waits to be pushed',
      row: {
        ...EVERYTHING,
        comments: {},
        checks: { isFailing: true, chain: 'fixed-local' },
        push: { canPush: true },
      },
      step: 'pushCheckFix',
    },
    {
      order: 5,
      name: 'a check fix is proposed',
      row: { ...EVERYTHING, comments: {}, push: {} },
      step: 'startCheckFix',
    },
    {
      order: 5,
      name: 'checks still red',
      row: { lifecycle: 'merge', checks: { isFailing: true } },
      step: 'fixChecks',
    },
    {
      order: 5,
      name: 'checks still red after an empty analysis',
      row: { lifecycle: 'merge', checks: { isFailing: true, chain: 'no-fix' } },
      step: 'fixChecks',
    },
    {
      order: 5,
      name: 'checks still red after a stopped fix',
      row: { checks: { isFailing: true, chain: 'fix-failed' } },
      step: 'fixChecks',
    },
    { order: 6, name: 'draft', row: { state: 'draft', lifecycle: 'markReady' }, step: 'markReady' },
    { order: 6, name: 'nobody asked', row: { lifecycle: 'requestReview' }, step: 'requestReview' },
    {
      order: 7,
      name: 'ready',
      row: { state: 'approved', lifecycle: 'merge' },
      step: 'merge',
    },
    {
      order: 8,
      name: 'merged, nothing to close',
      row: { ...EVERYTHING, state: 'merged' },
      step: null,
    },
    {
      order: 8,
      name: 'merged, the worktree is still there',
      row: { ...EVERYTHING, state: 'merged', closing: { canRemove: true, canArchive: true } },
      step: 'removeWorktree',
    },
    {
      order: 8,
      name: 'merged, the worktree is gone',
      row: { ...EVERYTHING, state: 'merged', closing: { canArchive: true } },
      step: 'archiveSession',
    },
  ] satisfies ReadonlyArray<{
    readonly order: number;
    readonly name: string;
    readonly row: RowParams;
    readonly step: ReturnType<typeof branchStepOf>;
  }>)('$order $name', ({ row, step }) => {
    expect(stepOf(row)).toBe(step);
  });
});

describe('branchStepOf keeps the order that cannot stick', () => {
  const redChecks: Partial<BranchCheckFacts> = { isFailing: true, chain: 'none' };

  it('resolves a conflict before it fixes red checks', () => {
    expect(stepOf({ lifecycle: 'resolve', hasConflicts: true, checks: redChecks })).toBe('resolve');
  });

  it('puts the commits of somebody else before a push that would replace them', () => {
    expect(stepOf({ push: { canPush: true, canBringIn: true } })).toBe('bringIn');
    expect(stepOf({ push: { canPush: false, canBringIn: true } })).toBe('bringIn');
    expect(stepOf({ comments: { fixable: 1 }, push: { canBringIn: true } })).toBe('fixComments');
  });

  it('still pushes and publishes before it resolves a conflict', () => {
    expect(
      stepOf({
        lifecycle: 'resolve',
        hasConflicts: true,
        checks: redChecks,
        push: { canPush: true },
      }),
    ).toBe('push');
    expect(
      stepOf({ lifecycle: 'resolve', hasConflicts: true, checks: redChecks, push: { replies: 1 } }),
    ).toBe('publish');
  });

  it('fixes red checks when there is no conflict to resolve', () => {
    expect(stepOf({ lifecycle: 'resolve', checks: redChecks })).toBe('fixChecks');
    expect(stepOf({ lifecycle: null, hasConflicts: true, checks: redChecks })).toBe('fixChecks');
  });

  it('draws no check step while the pushed fix waits for a new run, then reads the run', () => {
    const waiting = { isFailing: true, isAwaitingRun: true, chain: 'fixed-pushed' } as const;
    expect(stepOf({ lifecycle: null, checks: waiting })).toBeNull();
    expect(stepOf({ lifecycle: 'requestReview', checks: waiting })).toBe('requestReview');
    expect(stepOf({ lifecycle: null, checks: { ...waiting, isAwaitingRun: false } })).toBe(
      'fixChecks',
    );
  });
});

describe('branchStepOf while an agent works', () => {
  it('draws no step while a fix run works on the comments', () => {
    expect(stepOf({ ...EVERYTHING, comments: { isFixRunLive: true, fixable: 4 } })).toBe('working');
  });

  it.each(['analyzing', 'fixing'] as const)('draws no step while a check agent is %s', (chain) => {
    expect(stepOf({ lifecycle: 'merge', checks: { isFailing: true, chain } })).toBe('working');
  });

  it('still asks the question a working run waits on', () => {
    expect(stepOf({ comments: { isFixRunLive: true, questionThreadId: 'thread-ledger' } })).toBe(
      'answer',
    );
  });

  it('keeps a push that is already going up', () => {
    expect(
      stepOf({ ...EVERYTHING, comments: { isFixRunLive: true }, push: { isInFlight: true } }),
    ).toBe('push');
  });
});

describe('branchStepOf at both ends of a branch', () => {
  it('fixes the notes before a pull request, then follows the start step', () => {
    expect(stepOf({ state: 'none', lifecycle: 'openRequest', comments: { fixable: 4 } })).toBe(
      'fixComments',
    );
    expect(stepOf({ state: 'none', lifecycle: 'openRequest' })).toBe('openRequest');
    expect(stepOf({ state: 'none', lifecycle: 'resolve', comments: { fixable: 2 } })).toBe(
      'fixComments',
    );
    expect(stepOf({ state: 'none', lifecycle: null })).toBeNull();
  });

  it('answers, waits and applies before a pull request too', () => {
    const notes = { state: 'none' as const, lifecycle: 'openRequest' as const };
    expect(stepOf({ ...notes, comments: { questionThreadId: 'note-ledger' } })).toBe('answer');
    expect(stepOf({ ...notes, comments: { isFixRunLive: true, fixable: 1 } })).toBe('working');
    expect(stepOf({ ...notes, comments: { waitingFixes: 2 } })).toBe('apply');
  });

  it('reopens a closed pull request and nothing else', () => {
    expect(stepOf({ ...EVERYTHING, state: 'closed', lifecycle: 'reopen' })).toBe('reopen');
  });

  it('only moves commits and replies in the merge queue', () => {
    expect(stepOf({ ...EVERYTHING, state: 'queued', push: { canPush: true } })).toBe('push');
    expect(stepOf({ state: 'queued', lifecycle: 'merge' })).toBeNull();
  });

  it('keeps Retry push and Publish reachable as steps in the merge queue', () => {
    expect(stepOf({ ...EVERYTHING, state: 'queued' })).toBe('retryPush');
    expect(stepOf({ state: 'queued', lifecycle: 'merge', push: { replies: 2 } })).toBe('publish');
    expect(stepOf({ state: 'queued', push: { isInFlight: true, failed: 1 } })).toBe('push');
  });

  it('leaves a green, pushed branch to the pull request lifecycle', () => {
    expect(stepOf({ lifecycle: 'resolve', checks: { chain: 'no-fix' } })).toBe('resolve');
    expect(stepOf({ lifecycle: null })).toBeNull();
  });
});

describe('the commit step', () => {
  it('comes after the comments and before the push', () => {
    const push = { uncommitted: 1, canPush: true };
    expect(stepOf({ push, comments: { fixable: 1 } })).toBe('fixComments');
    expect(stepOf({ push })).toBe('commit');
    expect(stepOf({ push: { canPush: true } })).toBe('push');
  });

  it('comes before the pull request on a branch that has none', () => {
    const lifecycle = 'openRequest';
    expect(stepOf({ state: 'none', lifecycle, push: { uncommitted: 2 } })).toBe('commit');
    expect(stepOf({ state: 'none', lifecycle })).toBe('openRequest');
  });

  it.each(['merged', 'closed', 'queued'] as const)('is not there once it is %s', (state) => {
    expect(stepOf({ state, push: { uncommitted: 2 } })).not.toBe('commit');
  });
});
