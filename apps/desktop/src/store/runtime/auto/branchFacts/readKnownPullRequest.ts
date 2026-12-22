import { isPullRequestLive, type KnownPullRequest } from '@goodboy/core/auto';
import type { Database } from '@goodboy/db';
import type { ReadKnownPullRequestParams } from '../ports';
import { pullRequestsOfBranch, type SeenState } from './pullRequestsOfBranch';

type Params = Readonly<{
  db: Database;
  getState: () => SeenState;
  params: ReadKnownPullRequestParams;
}>;

export const readKnownPullRequest = async ({
  db,
  getState,
  params,
}: Params): Promise<KnownPullRequest | null> => {
  const known = await pullRequestsOfBranch({ db, getState, params });
  return known.filter((pullRequest) => isPullRequestLive({ pullRequest })).at(-1) ?? null;
};
