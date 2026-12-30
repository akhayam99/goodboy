import type { WorkspaceId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import { announceTeamChanged } from './announceTeamChanged';
import { changeTeamFeed } from './changeTeamFeed';
import { quietTeamCalls } from './quietTeamCalls';
import { readTeamKept } from './readTeamKept';
import { settleTeamChannels } from './settleTeamChannels';
import { tellTeamCalls } from './tellTeamCalls';

type Params = SliceDeps & {
  readonly workspaceId: WorkspaceId;
  readonly channelIds: ReadonlyArray<string>;
  readonly goneRowKeys?: ReadonlyArray<string>;
};

export const settleTeamFeed = async ({
  set,
  get,
  workspaceId,
  channelIds,
  goneRowKeys,
}: Params): Promise<void> => {
  const feed = get().teamFeeds[workspaceId];
  if (feed === undefined) {
    return;
  }
  const now = Date.now();
  try {
    await tellTeamCalls({ get, workspaceId, feed, channelIds, now });
  } catch (error: unknown) {
    console.warn('telling who named you failed', error);
  }
  const hasMoved = await settleTeamChannels({ workspaceId, feed, channelIds, now });
  if (hasMoved) {
    const kept = await readTeamKept({ person: feed.person });
    changeTeamFeed({ set, workspaceId, kept, now });
    announceTeamChanged();
  }
  await quietTeamCalls({ get, workspaceId, goneRowKeys });
};
