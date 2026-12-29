import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { NOTHING_CHANGED } from '../../store/slices/notifications/errorRecovery';
import { isTeamChannelFollowed } from './view/isTeamChannelFollowed';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
};

export const followTeamChannel = async ({ workspaceId, channelId }: Params): Promise<void> => {
  const { teamFeeds, updateSlackConfig, reportError } = useAppStore.getState();
  const channels = teamFeeds[workspaceId]?.channels ?? [];
  const wanted = channels.find((channel) => channel.channelId === channelId);
  if (wanted === undefined) {
    return;
  }
  try {
    await updateSlackConfig({
      workspaceId,
      update: ({ config }) => {
        const chosen =
          config.hasSelectedChannels === true
            ? config.followedChannels
            : channels
                .filter((channel) => isTeamChannelFollowed({ config, channel }))
                .map(({ channelId: id, name }) => ({ id, name }));
        const others = chosen.filter(({ id }) => id !== channelId);
        return {
          ...config,
          followedChannels: [...others, { id: channelId, name: wanted.name }],
          hasSelectedChannels: true,
        };
      },
    });
  } catch (error: unknown) {
    await reportError({
      title: `Couldn't follow #${wanted.name}`,
      error,
      recovery: NOTHING_CHANGED,
      workspaceId,
    });
  }
};
