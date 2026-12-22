import { isPullRequestLive, type KnownPullRequest } from '@goodboy/core/auto';
import { listMountPullRequestLinks, type Database } from '@goodboy/db';
import { brandId, type MountId } from '@goodboy/types';
import type { ReadKnownPullRequestParams } from '../ports';
import type { SeenState } from './readKnownPullRequest';

type Params = Readonly<{
  db: Database;
  getState: () => SeenState;
  params: ReadKnownPullRequestParams;
}>;

export const readPullRequestEnded = async ({ db, getState, params }: Params): Promise<boolean> => {
  const mountId = brandId<MountId>({ value: params.mountId });
  const seen = getState().mountGithub?.[mountId]?.pr ?? null;
  if (seen !== null) {
    const pullRequest: KnownPullRequest = {
      number: seen.number,
      url: seen.url,
      state: seen.state,
      checks: seen.checks,
    };
    return !isPullRequestLive({ pullRequest });
  }
  const links = await listMountPullRequestLinks({ db, sessionId: params.sessionId, mountId });
  const last = links.at(-1);
  if (last === undefined) {
    return false;
  }
  return !links.some((link) =>
    isPullRequestLive({
      pullRequest: { number: link.prNumber, url: link.url, state: link.state, checks: null },
    }),
  );
};
