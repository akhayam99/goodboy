import type { SlackIntegrationBinding } from '@goodboy/types';

type Params = {
  readonly config: SlackIntegrationBinding['config'];
  readonly channelId: string;
};

export const isTeamChannelFollowed = ({ config, channelId }: Params): boolean =>
  config.hasSelectedChannels !== true ||
  config.followedChannels.some((channel) => channel.id === channelId);
