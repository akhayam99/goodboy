import type { SlackIntegrationBinding } from '@goodboy/types';
import { isTeamTalkChannel } from '../rows/isTeamTalkChannel';
import type { TeamChannel } from '../rows/teamSnapshot';

type Params = {
  readonly config: SlackIntegrationBinding['config'];
  readonly channel: TeamChannel;
};

export const isTeamChannelFollowed = ({ config, channel }: Params): boolean => {
  if (channel.isFound || isTeamTalkChannel({ channel })) {
    return false;
  }
  return (
    config.hasSelectedChannels !== true ||
    config.followedChannels.some(({ id }) => id === channel.channelId)
  );
};
