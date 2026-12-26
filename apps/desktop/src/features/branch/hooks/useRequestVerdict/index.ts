import { useMemo } from 'react';
import type { PullRequestHost, PullRequestState } from '@goodboy/types';
import { useNow } from '../../../../shared/hooks/useNow';
import { pullRequestKindOf } from '../../../../shared/utils/pullRequestKind';
import type { SessionGithubState } from '../../../../store/types';
import type { FixRun } from '../../../resolve/fixRun';
import type { BranchReviewCounts } from '../../branchPrimary';
import type { BranchCommentFacts } from '../../branchStepOf';
import { branchWorkSentenceOf } from '../../branchWorkSentenceOf';
import { pullRequestRunsOf } from '../../pullRequestRunsOf';
import { requestVerdictFactsOf } from '../../requestVerdictFactsOf';
import {
  requestVerdictOf,
  type RequestVerdict,
  type RequestVerdictFacts,
} from '../../requestVerdictOf';
import type { BranchControls } from '../useBranchControls';
import type { PullRequestViewRead } from '../usePullRequestView';
import type { PullRequestReadiness } from '../usePullRequestReadiness';
import { unreachableSinceOf } from './unreachableSinceOf';

type Params = {
  readonly pr: PullRequestState | null;
  readonly host: PullRequestHost;
  readonly controls: Pick<
    BranchControls,
    | 'step'
    | 'primary'
    | 'uncommitted'
    | 'checkWork'
    | 'isAwaitingRun'
    | 'conflictFiles'
    | 'onlineCommits'
  >;
  readonly readiness: PullRequestReadiness;
  readonly read: Pick<PullRequestViewRead, 'view' | 'errorKind'>;
  readonly review: BranchReviewCounts;
  readonly comments: BranchCommentFacts;
  readonly run: FixRun | null;
  readonly github: SessionGithubState | null;
};

export type RequestVerdictRead = {
  readonly verdict: RequestVerdict | null;
  readonly facts: RequestVerdictFacts | null;
};

const NOT_READ: RequestVerdictRead = { verdict: null, facts: null };

const MINUTE_MS = 60_000;

export const useRequestVerdict = ({
  pr,
  host,
  controls,
  readiness,
  read,
  review,
  comments,
  run,
  github,
}: Params): RequestVerdictRead => {
  const now = useNow(MINUTE_MS);
  const { step, primary, checkWork, isAwaitingRun, conflictFiles, onlineCommits, uncommitted } =
    controls;
  const { view } = read;
  const detail = github?.detail ?? null;
  const isViewUnreachable = read.errorKind === 'network';
  const heldStep = step === 'merge' && primary === null ? null : step;
  return useMemo(() => {
    if (pr === null) {
      return NOT_READ;
    }
    const facts = requestVerdictFactsOf({
      pr,
      host,
      state: pullRequestKindOf({ state: pr.state, isDraft: pr.isDraft }),
      step: heldStep,
      facts: readiness.facts,
      readiness: readiness.readiness,
      reviewers: readiness.reviewers,
      runs: pullRequestRunsOf({ pr, detail, view }),
      review,
      comments,
      isAwaitingRun,
      conflictFiles,
      onlineCommits,
      unreachableSince: unreachableSinceOf({ host, github, isViewUnreachable }),
      work: branchWorkSentenceOf({ run, checkWork }),
      uncommitted,
      now,
    });
    return { verdict: requestVerdictOf({ facts }), facts };
  }, [
    checkWork,
    comments,
    conflictFiles,
    detail,
    github,
    heldStep,
    host,
    isAwaitingRun,
    isViewUnreachable,
    now,
    onlineCommits,
    pr,
    readiness.facts,
    readiness.readiness,
    readiness.reviewers,
    review,
    run,
    uncommitted,
    view,
  ]);
};
