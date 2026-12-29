import { leaveTeamChannel } from '@goodboy/db';
import type { SlackIntegrationBinding } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import type { SliceDeps } from '../../slice-types';
import { quietTeamCalls } from './quietTeamCalls';
import { teamWrites } from './teamWrites';
import type { LeaveTeamChannelsParams } from './types';

export const leaveTeamChannels = ({ get }: Pick<SliceDeps, 'get'>) => {
  return ({ workspaceId, channelIds }: LeaveTeamChannelsParams): Promise<void> =>
    teamWrites.queue.run({
      key: workspaceId,
      task: async () => {
        const { teamFeeds, workspaceIntegrations } = get();
        const config = workspaceIntegrations[workspaceId]?.find(
          (entry): entry is SlackIntegrationBinding => entry.provider === 'slack',
        )?.config;
        const person = teamFeeds[workspaceId]?.person ?? {
          source: 'slack' as const,
          teamId: config?.teamId ?? '',
          userId: config?.userId ?? '',
        };
        if (person.teamId === '' || person.userId === '') {
          return;
        }
        for (const channelId of channelIds) {
          teamWrites.settled.delete(`${workspaceId}:${channelId}`);
          await leaveTeamChannel({ db: tauriDatabase, person, channelId });
        }
        await quietTeamCalls({ get, workspaceId, leftChannelIds: channelIds });
      },
    });
};
