import { isTeamTalkChannel } from '../../../features/team/rows/isTeamTalkChannel';
import { teamReachOf } from '../../../features/team/rows/teamReachOf';
import type { TeamChannel } from '../../../features/team/rows/teamSnapshot';
import { teamRowKeyOf } from '../../../features/team/view/teamRowKeyOf';
import type { SliceDeps } from '../../slice-types';
import { changeTeamFeed } from './changeTeamFeed';
import { readTeamKept } from './readTeamKept';
import { settleTeamFeed } from './settleTeamFeed';
import type { TeamFeed } from './state';
import { teamWrites } from './teamWrites';
import type { ApplySlackSnapshotParams } from './types';

type MergeParams = {
  readonly known: ReadonlyArray<TeamChannel>;
  readonly fresh: ReadonlyArray<TeamChannel>;
  readonly channelId: string;
};

type GoneParams = {
  readonly before: TeamFeed;
  readonly after: TeamFeed | undefined;
  readonly channelId: string;
};

const mergedChannelsOf = ({ known, fresh, channelId }: MergeParams): ReadonlyArray<TeamChannel> => {
  const byId = new Map(known.map((channel) => [channel.channelId, channel]));
  const asked = byId.get(channelId);
  const isAnswered = fresh.some((channel) => channel.channelId === channelId);
  if (
    asked !== undefined &&
    !isAnswered &&
    (asked.isFound || isTeamTalkChannel({ channel: asked }))
  ) {
    byId.delete(channelId);
  }
  fresh.forEach((channel) => {
    const before = byId.get(channel.channelId);
    if (before === undefined || before.revision <= channel.revision) {
      byId.set(channel.channelId, channel);
    }
  });
  return [...byId.values()];
};

const goneRowKeysOf = ({ before, after, channelId }: GoneParams): ReadonlyArray<string> => {
  const left = after?.channels.find((channel) => channel.channelId === channelId);
  if (left !== undefined && !left.isFound) {
    return [];
  }
  const kept = new Set(after?.rows.map((row) => teamRowKeyOf(row)));
  return before.rows
    .filter((row) => row.isFound && row.channelId === channelId)
    .map((row) => teamRowKeyOf(row))
    .filter((key) => !kept.has(key));
};

export const applySlackSnapshot = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, channelId, snapshot }: ApplySlackSnapshotParams): Promise<void> =>
    teamWrites.queue.run({
      key: workspaceId,
      task: async () => {
        const person = get().teamFeeds[workspaceId]?.person;
        if (person?.teamId !== snapshot.teamId || person.userId !== snapshot.userId) {
          return;
        }
        const kept = await readTeamKept({ person });
        const before = get().teamFeeds[workspaceId];
        if (before === undefined) {
          return;
        }
        changeTeamFeed({
          set,
          workspaceId,
          kept,
          now: Date.now(),
          reach: teamReachOf({ snapshot }),
          threadFailures: snapshot.threadFailures,
          channels: ({ channels }) =>
            mergedChannelsOf({ known: channels, fresh: snapshot.channels, channelId }),
        });
        await settleTeamFeed({
          set,
          get,
          workspaceId,
          channelIds: snapshot.channels.map(({ channelId }) => channelId),
          goneRowKeys: goneRowKeysOf({ before, after: get().teamFeeds[workspaceId], channelId }),
        });
      },
    });
};
