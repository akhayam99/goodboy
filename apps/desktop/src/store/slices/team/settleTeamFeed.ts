import type { WorkspaceId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import { announceTeamChanged } from './announceTeamChanged';
import { changeTeamFeed } from './changeTeamFeed';
import { readTeamKept } from './readTeamKept';
import { settleTeamChannels } from './settleTeamChannels';

type Params = SliceDeps & {
  readonly workspaceId: WorkspaceId;
  readonly channelIds: ReadonlyArray<string>;
};

export const settleTeamFeed = async ({
  set,
  get,
  workspaceId,
  channelIds,
}: Params): Promise<void> => {
  const feed = get().teamFeeds[workspaceId];
  if (feed === undefined) {
    return;
  }
  const now = Date.now();
  const hasMoved = await settleTeamChannels({ workspaceId, feed, channelIds, now });
  if (!hasMoved) {
    return;
  }
  const kept = await readTeamKept({ person: feed.person });
  changeTeamFeed({ set, workspaceId, kept, now });
  announceTeamChanged();
};
