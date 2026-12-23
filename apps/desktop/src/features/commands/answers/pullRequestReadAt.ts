import type { MountId, PrCheckRun, PullRequestState, SessionId } from '@goodboy/types';
import { checksRunsOf } from '../../integrations/github/checksRollup';
import { branchGithubOf } from '../../../store/slices/github/branchGithubOf';
import { sessionPullRequestOf } from '../../../store/slices/review-source/sessionPullRequestOf';
import type { AppStore } from '../../../store/store';
import { mountInFrontOf } from '../resolve/mountInFrontOf';
import { epochOf } from './epochOf';
import { prReadOf, type PullRequestRead } from './prReadOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly number: number;
};

export type PullRequestReadAt = {
  readonly pr: PullRequestState;
  readonly runs: ReadonlyArray<PrCheckRun> | null;
  readonly read: PullRequestRead;
};

export const pullRequestReadAt = ({
  state,
  sessionId,
  mountId,
  number,
}: Params): PullRequestReadAt | null => {
  const isInFront = mountId === null || mountId === mountInFrontOf({ state, sessionId });
  const places = isInFront && mountId !== null ? [mountId, null] : [mountId];
  for (const place of places) {
    const pr = sessionPullRequestOf({ state, sessionId, mountId: place, prNumber: number });
    if (pr?.number === number) {
      const github = branchGithubOf({ state, sessionId, mountId: place });
      const runs = checksRunsOf({ pr, detail: github?.detail ?? null });
      const fetchedAt = epochOf({ iso: github?.detailFetchedAt ?? github?.fetchedAt });
      return { pr, runs, read: prReadOf({ pr, runs, fetchedAt }) };
    }
  }
  const github = mountId === null ? undefined : state.mountGithub[mountId];
  const listed = github?.prs.find((candidate) => candidate.number === number);
  if (listed === undefined) {
    return null;
  }
  const fetchedAt = epochOf({ iso: github?.fetchedAt });
  return { pr: listed, runs: null, read: prReadOf({ pr: listed, runs: null, fetchedAt }) };
};
