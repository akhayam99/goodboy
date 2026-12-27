import type { PrCheckRun, PullRequestHost, PullRequestState } from '@goodboy/types';
import type { PullRequestReviewerGroups } from '@goodboy/core/review-source';
import type { PullRequestPresentationState } from '../../shared/utils/pullRequestPresentation';
import { formatAge } from '../../shared/utils/time/formatAge';
import { formatClock } from '../../shared/utils/time/formatClock';
import type { PullRequestFacts } from '../actions/kinds/pullRequestFacts';
import { checksCountsOf } from '../integrations/github/checksRollup';
import type { OnlineCommit } from '../../store/runtime/worktreeStatuses/onlyOnline';
import type { PrMergeReadiness } from '../review/prMergeReadiness';
import type { BranchReviewCounts } from './branchPrimary';
import type { BranchCommentFacts, BranchStep } from './branchStepOf';
import type { RequestVerdictFacts } from './requestVerdictOf';

type Params = {
  readonly pr: PullRequestState;
  readonly host: PullRequestHost;
  readonly state: PullRequestPresentationState;
  readonly step: BranchStep;
  readonly facts: PullRequestFacts;
  readonly readiness: PrMergeReadiness;
  readonly reviewers: PullRequestReviewerGroups;
  readonly runs: ReadonlyArray<PrCheckRun> | null;
  readonly review: BranchReviewCounts;
  readonly comments: BranchCommentFacts;
  readonly isAwaitingRun: boolean;
  readonly conflictFiles: number;
  readonly onlineCommits: ReadonlyArray<OnlineCommit>;
  readonly unreachableSince: string | null;
  readonly work: string | null;
  readonly uncommitted: number;
  readonly now: number;
};

type ReviewersParams = Pick<Params, 'reviewers'> & {
  readonly state: 'pending' | 'changes_requested';
};

const loginsOf = ({ reviewers, state }: ReviewersParams): ReadonlyArray<string> =>
  reviewers.people
    .filter((reviewer) => reviewer.state === state)
    .map((reviewer) => reviewer.person.login);

type WaitsParams = Pick<Params, 'reviewers'> & {
  readonly facts: Pick<PullRequestFacts, 'review' | 'changesRequestedBy'>;
};

const waitsForOf = ({ reviewers, facts }: WaitsParams): ReadonlyArray<string> => {
  const pending = loginsOf({ reviewers, state: 'pending' });
  if (facts.review !== 'changes_requested') {
    return pending;
  }
  if (loginsOf({ reviewers, state: 'changes_requested' }).length > 0) {
    return [];
  }
  const askers = new Set(facts.changesRequestedBy.map((login) => login.toLowerCase()));
  return pending.filter((login) => askers.has(login.toLowerCase()));
};

type AgeParams = Pick<Params, 'pr' | 'state' | 'now'>;

const settledAgeOf = ({ pr, state, now }: AgeParams): string | null => {
  if (state !== 'merged' || pr.mergedAt == null) {
    return null;
  }
  return formatAge({ from: pr.mergedAt, now });
};

type ReasonParams = Pick<Params, 'readiness'>;

const heldReasonOf = ({ readiness }: ReasonParams): string | null => {
  const reason = readiness.blockers[0] ?? readiness.caveats[0] ?? null;
  return reason === null ? null : reason.replace(/\.$/, '');
};

export const requestVerdictFactsOf = ({
  pr,
  host,
  state,
  step,
  facts,
  readiness,
  reviewers,
  runs,
  review,
  comments,
  isAwaitingRun,
  conflictFiles,
  onlineCommits,
  unreachableSince,
  work,
  uncommitted,
  now,
}: Params): RequestVerdictFacts => {
  const counts = runs === null ? null : checksCountsOf({ checks: runs });
  const asked = loginsOf({ reviewers, state: 'changes_requested' });
  return {
    state,
    step,
    host,
    base: pr.baseBranch === '' ? 'the target' : pr.baseBranch,
    author: pr.author?.login ?? null,
    isOwn: facts.isOwn,
    isReachable: unreachableSince === null,
    readAt:
      unreachableSince === null || unreachableSince === ''
        ? null
        : formatClock({ at: unreachableSince }),
    settledAge: settledAgeOf({ pr, state, now }),
    commentsRead: facts.commentsRead ?? 'read',
    comments: facts.commentsNeedYou,
    isHeldByThreads: pr.isHeldByThreads === true,
    waitingFixes: comments.waitingFixes,
    checks: facts.checks,
    failingChecks: facts.failingChecks.length,
    checksDone: counts === null ? null : counts.passed + counts.skipped + counts.failing,
    checksTotal: runs === null ? null : runs.length,
    isAwaitingRun,
    review: facts.review,
    changesBy: asked.length > 0 ? asked : facts.changesRequestedBy,
    waitsFor: waitsForOf({ reviewers, facts }),
    isPushing: review.isPushing || review.push.state !== 'idle',
    onlineCommits,
    unpushed: facts.unpushed,
    uncommitted,
    replies: review.replies,
    hasConflicts: facts.hasConflicts,
    conflictFiles,
    isStopOpen: facts.isRebaseStopOpen,
    isAutoMerge: pr.isAutoMerge === true,
    queuePosition: pr.mergeQueue?.position ?? null,
    isMergeKnown: readiness.status !== 'unknown',
    work,
    blockedReason: heldReasonOf({ readiness }),
  };
};
