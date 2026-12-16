import type { PullRequestState, PullRequestStateKind, SessionId } from '@goodboy/types';
import {
  checksCountsOf,
  checksRunsOf,
  isFailingConclusion,
  type ChecksCounts,
} from '../../integrations/github/checksRollup';
import { branchGithubOf } from '../../../store/slices/github/branchGithubOf';
import { sessionPullRequestOf } from '../../../store/slices/review-source/sessionPullRequestOf';
import type { AppStore } from '../../../store/store';
import type { AnswerFact } from '../answer';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

type PrParams = {
  readonly pr: PullRequestState;
};

export type PullRequestRead = {
  readonly state: PullRequestStateKind;
  readonly checksLine: string;
  readonly facts: ReadonlyArray<AnswerFact>;
  readonly fetchedAt: number | null;
  readonly isGreen: boolean;
};

const MAX_FAILING_NAMES = 3;

const STATE_WORD: Readonly<Record<PullRequestStateKind, string>> = {
  draft: 'Draft',
  open: 'Open',
  approved: 'Approved',
  queued: 'In the merge queue',
  merged: 'Merged',
  closed: 'Closed',
};

const reviewWordOf = ({ pr }: PrParams): string => {
  if (pr.reviewDecision === 'approved') {
    return 'Approved';
  }
  if (pr.reviewDecision === 'changes_requested') {
    return 'Changes requested';
  }
  return pr.reviewDecision === 'review_required' || pr.hasReviewRequests === true
    ? 'Waiting for review'
    : 'No review yet';
};

const mergeWordOf = ({ pr }: PrParams): string => {
  if (pr.state === 'merged' || pr.state === 'closed') {
    return STATE_WORD[pr.state];
  }
  if (pr.mergeable === null) {
    return 'Not known yet';
  }
  return pr.mergeable ? 'Yes' : 'No, it has conflicts';
};

const rollupLineOf = ({ pr }: PrParams): string => {
  if (pr.checks === 'success') {
    return 'Checks passed';
  }
  if (pr.checks === 'failure') {
    return 'Checks failing';
  }
  return pr.checks === 'pending' ? 'Checks still running' : 'No checks reported';
};

type TimeParams = {
  readonly iso: string | null | undefined;
};

type LineParams = PrParams & {
  readonly counts: ChecksCounts | null;
  readonly total: number;
};

const checksLineOf = ({ pr, counts, total }: LineParams): string => {
  if (counts === null || total === 0) {
    return rollupLineOf({ pr });
  }
  if (counts.failing > 0) {
    return `${counts.failing} of ${total} checks failing`;
  }
  if (counts.running > 0) {
    return `${counts.passed} of ${total} checks passed, ${counts.running} still running`;
  }
  return total === 1 ? 'The one check passed' : `All ${total} checks passed`;
};

const timeOf = ({ iso }: TimeParams): number | null => {
  const at = iso == null ? Number.NaN : Date.parse(iso);
  return Number.isFinite(at) ? at : null;
};

export const pullRequestReadOf = ({ state, sessionId }: Params): PullRequestRead | null => {
  const pr = sessionPullRequestOf({ state, sessionId });
  if (pr === null) {
    return null;
  }
  const github = branchGithubOf({ state, sessionId });
  const runs = checksRunsOf({ pr, detail: github?.detail ?? null });
  const counts = runs === null ? null : checksCountsOf({ checks: runs });
  const total = runs?.length ?? 0;
  const failing = (runs ?? []).filter((run) => isFailingConclusion(run)).map((run) => run.name);
  const checksLine = checksLineOf({ pr, counts, total });
  const facts: ReadonlyArray<AnswerFact> = [
    { label: 'Pull request', value: `#${pr.number} · ${STATE_WORD[pr.state]}` },
    ...(failing.length === 0
      ? []
      : [{ label: 'Failing', value: failing.slice(0, MAX_FAILING_NAMES).join(', ') }]),
    { label: 'Review', value: reviewWordOf({ pr }) },
    { label: 'Can merge', value: mergeWordOf({ pr }) },
  ];
  return {
    state: pr.state,
    checksLine,
    facts,
    fetchedAt: timeOf({ iso: github?.detailFetchedAt ?? github?.fetchedAt }),
    isGreen: counts === null ? pr.checks === 'success' : counts.failing + counts.running === 0,
  };
};
