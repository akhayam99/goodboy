import type { KnownPullRequest } from '@goodboy/core/auto';
import { listMountPullRequestLinks, type Database } from '@goodboy/db';
import { brandId, type MountId } from '@goodboy/types';
import type { ReadKnownPullRequestParams } from '../ports';

type SeenPullRequest = Readonly<{
  number: number;
  url: string;
  state: string;
  headBranch: string;
  checks: KnownPullRequest['checks'];
}>;

export type SeenState = Readonly<{
  mountGithub?: Readonly<Record<string, Readonly<{ pr: SeenPullRequest | null }> | undefined>>;
}>;

type Params = Readonly<{
  db: Database;
  getState: () => SeenState;
  params: ReadKnownPullRequestParams;
}>;

export const pullRequestsOfBranch = async ({
  db,
  getState,
  params,
}: Params): Promise<ReadonlyArray<KnownPullRequest>> => {
  const mountId = brandId<MountId>({ value: params.mountId });
  const seen = getState().mountGithub?.[mountId]?.pr ?? null;
  if (seen !== null && seen.headBranch === params.branch) {
    return [{ number: seen.number, url: seen.url, state: seen.state, checks: seen.checks }];
  }
  const links = await listMountPullRequestLinks({ db, sessionId: params.sessionId, mountId });
  return links
    .filter((link) => link.headBranch === params.branch)
    .map((link): KnownPullRequest => ({
      number: link.prNumber,
      url: link.url,
      state: link.state,
      checks: null,
    }));
};
