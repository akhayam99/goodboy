import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { TeamChannel } from '../rows/teamSnapshot';
import { isTeamChannelFollowed } from '../view/isTeamChannelFollowed';
import { slackBindingOf } from './slackBindingOf';

type Params = {
  readonly state: Pick<AppStore, 'workspaceIntegrations' | 'teamFeeds'>;
  readonly workspaceId: WorkspaceId;
};

export const openChannelsOf = ({ state, workspaceId }: Params): ReadonlyArray<TeamChannel> => {
  const slack = slackBindingOf({ state, workspaceId });
  if (slack === null) {
    return [];
  }
  return (state.teamFeeds[workspaceId]?.channels ?? []).filter(
    (channel) =>
      channel.kind === 'public' && isTeamChannelFollowed({ config: slack.config, channel }),
  );
};
