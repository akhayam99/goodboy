import type { SessionId } from '@goodboy/types';
import { checksRunsOf } from '../../integrations/github/checksRollup';
import { branchGithubOf } from '../../../store/slices/github/branchGithubOf';
import { sessionPullRequestOf } from '../../../store/slices/review-source/sessionPullRequestOf';
import type { AppStore } from '../../../store/store';
import { epochOf } from './epochOf';
import { prReadOf, type PullRequestRead } from './prReadOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const pullRequestReadOf = ({ state, sessionId }: Params): PullRequestRead | null => {
  const pr = sessionPullRequestOf({ state, sessionId });
  if (pr === null) {
    return null;
  }
  const github = branchGithubOf({ state, sessionId });
  return prReadOf({
    pr,
    runs: checksRunsOf({ pr, detail: github?.detail ?? null }),
    fetchedAt: epochOf({ iso: github?.detailFetchedAt ?? github?.fetchedAt }),
  });
};
