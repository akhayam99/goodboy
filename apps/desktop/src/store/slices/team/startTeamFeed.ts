import { pruneTeamMarks } from '@goodboy/db';
import { TEAM_DAYS } from '../../../features/team/rows/TEAM_DAYS';
import { teamReachOf } from '../../../features/team/rows/teamReachOf';
import type { TeamChannel } from '../../../features/team/rows/teamSnapshot';
import { tauriDatabase } from '../../../shared/lib/db';
import type { SliceDeps } from '../../slice-types';
import type { TeamFeed } from './state';
import { readTeamKept } from './readTeamKept';
import { settleTeamFeed } from './settleTeamFeed';
import { teamFeedOf } from './teamFeedOf';
import { teamWrites } from './teamWrites';
import type { StartTeamFeedParams } from './types';
import { withMendedReplies } from './withMendedReplies';

type NewerParams = {
  readonly previous: TeamFeed | null;
  readonly channels: ReadonlyArray<TeamChannel>;
};

const newerChannelsOf = ({ previous, channels }: NewerParams): ReadonlyArray<TeamChannel> => {
  const known = new Map(previous?.channels.map((channel) => [channel.channelId, channel]));
  return channels.map((channel) => {
    const before = known.get(channel.channelId);
    return before !== undefined && before.revision > channel.revision ? before : channel;
  });
};

const pruneOnce = async (): Promise<void> => {
  if (teamWrites.settled.has(teamWrites.prunedKey)) {
    return;
  }
  teamWrites.settled.set(teamWrites.prunedKey, 'yes');
  const beforeTs = ((Date.now() - TEAM_DAYS.forgottenAfterMs) / 1000).toFixed(6);
  try {
    await pruneTeamMarks({ db: tauriDatabase, beforeTs });
  } catch (error: unknown) {
    console.warn('forgetting old Slack marks failed', error);
  }
};

export const startTeamFeed = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, person, snapshot }: StartTeamFeedParams): Promise<void> =>
    teamWrites.queue.run({
      key: workspaceId,
      task: async () => {
        await pruneOnce();
        const kept = await readTeamKept({ person });
        const now = Date.now();
        set((state) => {
          const before = state.teamFeeds[workspaceId];
          const isSamePerson =
            before?.person.teamId === person.teamId && before.person.userId === person.userId;
          const previous = isSamePerson ? before : null;
          const channels = newerChannelsOf({ previous, channels: snapshot.channels });
          const { threadFailures } = snapshot;
          const feed = teamFeedOf({
            workspaceId,
            person,
            reach: teamReachOf({ snapshot }),
            channels,
            threadFailures,
            kept,
            now,
            previous,
          });
          return {
            teamFeeds: { ...state.teamFeeds, [workspaceId]: feed },
            ...withMendedReplies({
              teamReplies: state.teamReplies,
              workspaceId,
              before: previous?.reach.rights ?? null,
              after: feed.reach.rights,
            }),
          };
        });
        await settleTeamFeed({
          set,
          get,
          workspaceId,
          channelIds: snapshot.channels.map(({ channelId }) => channelId),
        });
      },
    });
};
