// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PullRequestState } from '@goodboy/types';
import type { FactRead } from '../../shared/lib/factRead';
import { evaluatePrMergeReadiness } from '../review/prMergeReadiness';
import { NO_COMMENT_FACTS, branchStepsOf } from './branchStepOf';
import { pullRequestNextStepOf } from './pullRequestNextStepOf';
import { NO_VERDICT_FACTS, requestVerdictOf } from './requestVerdictOf';

const STATES = ['open', 'approved', 'draft', 'queued'] as const;
const CHECKS = ['none', 'pending', 'failing', 'green', 'unknown'] as const;
const REVIEWS: ReadonlyArray<PullRequestState['reviewDecision']> = [
  null,
  'approved',
  'changes_requested',
  'review_required',
];
const COMMENTS = [0, 2] as const;
const READS: ReadonlyArray<FactRead> = ['read', 'reading', 'failed'];
const UNPUSHED = [0, 1] as const;
const MERGEABLE = [true, false, null] as const;
const OWNERS = [true, false] as const;

type Mix = {
  readonly state: (typeof STATES)[number];
  readonly checks: (typeof CHECKS)[number];
  readonly review: PullRequestState['reviewDecision'];
  readonly comments: number;
  readonly commentsRead: FactRead;
  readonly unpushed: number;
  readonly isMergeable: boolean | null;
  readonly isOwn: boolean;
};

const MIXES: ReadonlyArray<Mix> = STATES.flatMap((state) =>
  CHECKS.flatMap((checks) =>
    REVIEWS.flatMap((review) =>
      COMMENTS.flatMap((comments) =>
        READS.flatMap((commentsRead) =>
          UNPUSHED.flatMap((unpushed) =>
            MERGEABLE.flatMap((isMergeable) =>
              OWNERS.map((isOwn) => ({
                state,
                checks,
                review,
                comments,
                commentsRead,
                unpushed,
                isMergeable,
                isOwn,
              })),
            ),
          ),
        ),
      ),
    ),
  ),
);

type MixParams = {
  readonly mix: Mix;
};

const headOf = ({ mix }: MixParams) => {
  const hasConflicts = mix.isMergeable === false;
  const readiness = evaluatePrMergeReadiness({
    facts: {
      pr: { baseBranch: 'main', mergeable: mix.isMergeable },
      phase: mix.state === 'approved' ? 'open' : mix.state,
      checks: mix.checks,
      failingChecks: mix.checks === 'failing' ? ['lint'] : [],
      runningChecks: 0,
      review: mix.review,
      changesRequestedBy: [],
      hasConflicts,
      writeInFlight: null,
      commentsNeedYou: mix.comments,
      isFixRunLive: false,
      unpushed: mix.unpushed,
      commentsRead: mix.commentsRead,
    },
  });
  const lifecycle = pullRequestNextStepOf({
    state: mix.state,
    facts: {
      checks: mix.checks,
      review: mix.review,
      hasConflicts,
      commentsNeedYou: mix.comments,
      isOwn: mix.isOwn,
      askAgain: [],
    },
    readiness,
    hasReviewer: true,
    behind: 0,
    isStopOpen: false,
  });
  const [step = null] = branchStepsOf({
    state: mix.state,
    lifecycle,
    hasConflicts,
    comments: { ...NO_COMMENT_FACTS, fixable: mix.comments },
    checks: { isFailing: mix.checks === 'failing', isAwaitingRun: false, chain: 'none' },
    push: { isInFlight: false, failed: 0, canPush: mix.unpushed > 0, replies: 0 },
  });
  const verdict = requestVerdictOf({
    facts: {
      ...NO_VERDICT_FACTS,
      state: mix.state,
      step,
      isOwn: mix.isOwn,
      comments: mix.comments,
      commentsRead: mix.commentsRead,
      checks: mix.checks,
      failingChecks: mix.checks === 'failing' ? 1 : 0,
      review: mix.review,
      unpushed: mix.unpushed,
      hasConflicts,
      isMergeKnown: readiness.status !== 'unknown',
      blockedReason: readiness.blockers[0] ?? null,
    },
  });
  return { step, verdict };
};

describe('the head and its line, for every mix of facts', () => {
  it('merges if and only if the line says it is ready', () => {
    const wrong = MIXES.filter((mix) => {
      const { step, verdict } = headOf({ mix });
      return (step === 'merge') !== (verdict.kind === 'ready');
    });

    expect(MIXES.some((mix) => headOf({ mix }).step === 'merge')).toBe(true);
    expect(wrong).toEqual([]);
  });

  it('never merges on comments that are not read, or that wait for you', () => {
    const merging = MIXES.filter((mix) => headOf({ mix }).step === 'merge');

    expect(merging.filter((mix) => mix.commentsRead !== 'read' || mix.comments > 0)).toEqual([]);
  });

  it('always has something to say', () => {
    expect(MIXES.filter((mix) => headOf({ mix }).verdict.long.trim() === '')).toEqual([]);
  });
});
