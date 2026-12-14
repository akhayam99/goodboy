import { isPullRequestLive, type KnownPullRequest } from '@goodboy/core/auto';
import { listMountPullRequestLinks, type Database } from '@goodboy/db';
import { brandId, type MountId } from '@goodboy/types';
import type { ReadKnownPullRequestParams } from '../ports';

type SeenPullRequest = Readonly<{
  number: number;
  url: string;
  state: string;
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

export const readKnownPullRequest = async ({
  db,
  getState,
  params,
}: Params): Promise<KnownPullRequest | null> => {
  const mountId = brandId<MountId>({ value: params.mountId });
  const seen = getState().mountGithub?.[mountId]?.pr ?? null;
  if (seen !== null) {
    const pullRequest: KnownPullRequest = {
      number: seen.number,
      url: seen.url,
      state: seen.state,
      checks: seen.checks,
    };
    return isPullRequestLive({ pullRequest }) ? pullRequest : null;
  }
  const links = await listMountPullRequestLinks({ db, sessionId: params.sessionId, mountId });
  const live = links
    .map((link): KnownPullRequest => ({
      number: link.prNumber,
      url: link.url,
      state: link.state,
      checks: null,
    }))
    .filter((pullRequest) => isPullRequestLive({ pullRequest }));
  return live.at(-1) ?? null;
};
