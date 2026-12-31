import type { WorkspaceId } from '@goodboy/types';
import type { TeamFeed } from '../../../store/slices/team/state';
import type { AppStore } from '../../../store/store';
import { slackBindingOf } from '../look/slackBindingOf';

type Params = {
  readonly state: Pick<AppStore, 'workspaceIntegrations' | 'teamFeeds'>;
  readonly workspaceId: WorkspaceId;
};

export const ownFeedOf = ({ state, workspaceId }: Params): TeamFeed | null => {
  const feed = state.teamFeeds[workspaceId];
  const slack = slackBindingOf({ state, workspaceId });
  if (feed === undefined || slack === null) {
    return null;
  }
  const { teamId, userId } = slack.config;
  const isSamePerson = feed.person.teamId === teamId && feed.person.userId === userId;
  return userId === '' || isSamePerson ? feed : null;
};
