import { isPullRequestLive } from '@goodboy/core/auto';
import type { Database } from '@goodboy/db';
import type { ReadKnownPullRequestParams } from '../ports';
import type { PullRequestEnd } from './pullRequestEnd';
import { pullRequestsOfBranch, type SeenState } from './pullRequestsOfBranch';

type Params = Readonly<{
  db: Database;
  getState: () => SeenState;
  params: ReadKnownPullRequestParams;
}>;

export const readPullRequestEnded = async ({
  db,
  getState,
  params,
}: Params): Promise<PullRequestEnd | null> => {
  const known = await pullRequestsOfBranch({ db, getState, params });
  if (known.length === 0 || known.some((pullRequest) => isPullRequestLive({ pullRequest }))) {
    return null;
  }
  return known.some((pullRequest) => pullRequest.state === 'merged') ? 'merged' : 'closed';
};
