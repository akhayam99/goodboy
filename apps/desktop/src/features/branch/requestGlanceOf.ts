import type { PullRequestChecks, PullRequestHost, PullRequestState } from '@goodboy/types';
import type { PullRequestPresentationState } from '../../shared/utils/pullRequestPresentation';
import { evaluatePrMergeReadiness } from '../review/prMergeReadiness';
import { NO_COMMENT_FACTS, branchStepsOf, type BranchStep } from './branchStepOf';
import { pullRequestNextStepOf } from './pullRequestNextStepOf';
import {
  NO_VERDICT_FACTS,
  requestVerdictOf,
  type RequestVerdict,
  type RequestVerdictFacts,
} from './requestVerdictOf';

export type RequestGlanceFacts = {
  readonly state: PullRequestPresentationState;
  readonly checks: PullRequestChecks;
  readonly review: PullRequestState['reviewDecision'];
  readonly isMergeable: boolean | null;
  readonly isHeldByThreads?: boolean;
  readonly isChecksAbsent?: boolean;
  readonly isReviewOptional?: boolean;
  readonly host?: PullRequestHost;
  readonly base?: string;
  readonly unpushed?: number;
  readonly failingChecks?: number;
  readonly openThreads?: number | null;
};

const CHECKS_PHASE = {
  success: 'green',
  failure: 'failing',
  pending: 'pending',
} as const satisfies Readonly<
  Record<Exclude<PullRequestChecks, null>, RequestVerdictFacts['checks']>
>;

const PHASE = {
  none: 'none',
  draft: 'draft',
  open: 'open',
  approved: 'open',
  queued: 'queued',
  merged: 'merged',
  closed: 'closed',
} as const satisfies Readonly<
  Record<PullRequestPresentationState, 'none' | 'draft' | 'open' | 'queued' | 'merged' | 'closed'>
>;

type FactsParams = {
  readonly facts: RequestGlanceFacts;
};

const checksPhaseOf = ({ facts }: FactsParams): RequestVerdictFacts['checks'] =>
  facts.checks === null ? 'none' : CHECKS_PHASE[facts.checks];

const isAskedForChanges = ({ facts }: FactsParams): boolean =>
  facts.review === 'changes_requested' && (facts.openThreads ?? null) === null;

const isBlind = ({ facts }: FactsParams): boolean =>
  facts.state !== 'approved' &&
  facts.checks === null &&
  facts.review === null &&
  !(facts.isChecksAbsent === true && facts.isReviewOptional === true);

const glanceStepOf = ({ facts }: FactsParams): BranchStep => {
  const checks = checksPhaseOf({ facts });
  const openThreads = facts.openThreads ?? 0;
  const unpushed = facts.unpushed ?? 0;
  const hasConflicts = facts.isMergeable === false;
  const readiness = evaluatePrMergeReadiness({
    facts: {
      pr: {
        baseBranch: facts.base ?? 'main',
        mergeable: facts.isMergeable ?? true,
        isHeldByThreads: facts.isHeldByThreads === true,
      },
      phase: PHASE[facts.state],
      checks,
      failingChecks: [],
      runningChecks: 0,
      review: facts.review,
      changesRequestedBy: [],
      hasConflicts,
      writeInFlight: null,
      commentsNeedYou: openThreads,
      isFixRunLive: false,
      unpushed,
    },
  });
  const lifecycle = pullRequestNextStepOf({
    state: facts.state,
    facts: {
      checks,
      review: facts.review,
      hasConflicts,
      commentsNeedYou: openThreads,
      askAgain: [],
    },
    readiness,
    hasReviewer: true,
    isStopOpen: false,
  });
  const [step = null] = branchStepsOf({
    state: facts.state,
    lifecycle,
    hasConflicts,
    comments: {
      ...NO_COMMENT_FACTS,
      fixable: isAskedForChanges({ facts }) ? 1 : openThreads,
    },
    checks: { isFailing: checks === 'failing', isAwaitingRun: false, chain: 'none' },
    push: { isInFlight: false, failed: 0, canPush: unpushed > 0, replies: 0 },
  });
  return step === 'merge' && isBlind({ facts }) ? 'requestReview' : step;
};

export const requestGlanceOf = ({ facts }: FactsParams): RequestVerdict =>
  requestVerdictOf({
    facts: {
      ...NO_VERDICT_FACTS,
      state: facts.state,
      step: glanceStepOf({ facts }),
      host: facts.host ?? 'github',
      base: facts.base ?? 'main',
      comments: facts.openThreads ?? 0,
      isHeldByThreads: facts.isHeldByThreads === true,
      checks: checksPhaseOf({ facts }),
      failingChecks: facts.failingChecks ?? 0,
      review: facts.review,
      unpushed: facts.unpushed ?? 0,
      hasConflicts: facts.isMergeable === false,
    },
  });
