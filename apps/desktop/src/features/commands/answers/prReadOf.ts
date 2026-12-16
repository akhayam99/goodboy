import type { PrCheckRun, PullRequestState, PullRequestStateKind } from '@goodboy/types';
import {
  checksCountsOf,
  isFailingConclusion,
  type ChecksCounts,
} from '../../integrations/github/checksRollup';
import type { AnswerFact } from '../answer';

type Params = {
  readonly pr: PullRequestState;
  readonly runs: ReadonlyArray<PrCheckRun> | null;
  readonly fetchedAt: number | null;
};

export type ChecksState = 'failing' | 'running' | 'passed' | 'none';

type PrParams = {
  readonly pr: PullRequestState;
};

export type PullRequestRead = {
  readonly number: number;
  readonly title: string;
  readonly state: PullRequestStateKind;
  readonly failingCount: number | null;
  readonly runningCount: number | null;
  readonly passedCount: number | null;
  readonly total: number;
  readonly checksLine: string;
  readonly facts: ReadonlyArray<AnswerFact>;
  readonly fetchedAt: number | null;
  readonly checksState: ChecksState;
  readonly reviewDecision: PullRequestState['reviewDecision'];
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

const checksStateOf = ({ pr, counts, total }: LineParams): ChecksState => {
  if (counts === null || total === 0) {
    if (pr.checks === 'success') {
      return 'passed';
    }
    if (pr.checks === 'failure') {
      return 'failing';
    }
    return pr.checks === 'pending' ? 'running' : 'none';
  }
  if (counts.failing > 0) {
    return 'failing';
  }
  return counts.running > 0 ? 'running' : 'passed';
};

export const prReadOf = ({ pr, runs, fetchedAt }: Params): PullRequestRead => {
  const counts = runs === null ? null : checksCountsOf({ checks: runs });
  const total = runs?.length ?? 0;
  const failing = (runs ?? []).filter((run) => isFailingConclusion(run)).map((run) => run.name);
  const facts: ReadonlyArray<AnswerFact> = [
    { label: 'Pull request', value: `#${pr.number} · ${STATE_WORD[pr.state]}` },
    ...(failing.length === 0
      ? []
      : [{ label: 'Failing', value: failing.slice(0, MAX_FAILING_NAMES).join(', ') }]),
    { label: 'Review', value: reviewWordOf({ pr }) },
    { label: 'Can merge', value: mergeWordOf({ pr }) },
  ];
  const checksState = checksStateOf({ pr, counts, total });
  const isCounted = counts !== null && total > 0;
  return {
    number: pr.number,
    title: pr.title,
    state: pr.state,
    failingCount: isCounted ? counts.failing : null,
    runningCount: isCounted ? counts.running : null,
    passedCount: isCounted ? counts.passed : null,
    total,
    checksLine: checksLineOf({ pr, counts, total }),
    facts,
    fetchedAt,
    checksState,
    reviewDecision: pr.reviewDecision,
  };
};
