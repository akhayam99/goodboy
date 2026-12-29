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
  if (known.some((pullRequest) => isPullRequestLive({ pullRequest }))) {
    return null;
  }
  const merged = known.filter((pullRequest) => pullRequest.state === 'merged').at(-1);
  if (merged !== undefined) {
    return { state: 'merged', number: merged.number };
  }
  const closed = known.at(-1);
  return closed === undefined ? null : { state: 'closed', number: closed.number };
};
