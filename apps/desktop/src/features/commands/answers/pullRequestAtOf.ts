import type { MountId, PrCheckRun, PullRequestState, SessionId } from '@goodboy/types';
import { checksRunsOf } from '../../integrations/github/checksRollup';
import { branchGithubOf } from '../../../store/slices/github/branchGithubOf';
import { sessionPullRequestOf } from '../../../store/slices/review-source/sessionPullRequestOf';
import type { AppStore } from '../../../store/store';
import { mountInFrontOf } from '../resolve/mountInFrontOf';
import { epochOf } from './epochOf';
import { pullRequestTargetOf } from '../map/pullRequestTargetOf';
import type { PullRequestRef } from '../resolvedArgs';
import { prReadOf, type PullRequestRead } from './prReadOf';

type Params = {
  readonly state: AppStore;
  readonly pullRequest: PullRequestRef;
};

export type PullRequestAt = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly pr: PullRequestState;
  readonly runs: ReadonlyArray<PrCheckRun> | null;
  readonly read: PullRequestRead;
};

export const pullRequestAtOf = ({ state, pullRequest }: Params): PullRequestAt | null => {
  const target = pullRequestTargetOf({ state, pr: pullRequest });
  if (target === null) {
    return null;
  }
  const { sessionId } = target;
  const { number } = pullRequest;
  const exact = target.mountId ?? null;
  const isInFront = exact === null || exact === mountInFrontOf({ state, sessionId });
  const places = isInFront && exact !== null ? [exact, null] : [exact];
  for (const place of places) {
    const pr = sessionPullRequestOf({ state, sessionId, mountId: place, prNumber: number });
    if (pr?.number === number) {
      const github = branchGithubOf({ state, sessionId, mountId: place });
      const runs = checksRunsOf({ pr, detail: github?.detail ?? null });
      const fetchedAt = epochOf({ iso: github?.detailFetchedAt ?? github?.fetchedAt });
      return { sessionId, mountId: exact, pr, runs, read: prReadOf({ pr, runs, fetchedAt }) };
    }
  }
  const github = exact === null ? undefined : state.mountGithub[exact];
  const listed = github?.prs.find((candidate) => candidate.number === number);
  if (listed === undefined) {
    return null;
  }
  const fetchedAt = epochOf({ iso: github?.fetchedAt });
  const read = prReadOf({ pr: listed, runs: null, fetchedAt });
  return { sessionId, mountId: exact, pr: listed, runs: null, read };
};
