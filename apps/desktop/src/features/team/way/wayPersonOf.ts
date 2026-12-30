import type { TeamPerson, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { slackBindingOf } from '../look/slackBindingOf';
import { ownFeedOf } from './ownFeedOf';

type Params = {
  readonly state: Pick<AppStore, 'workspaceIntegrations' | 'teamFeeds'>;
  readonly workspaceId: WorkspaceId;
};

export const wayPersonOf = ({
  state,
  workspaceId,
}: Params): Pick<TeamPerson, 'teamId' | 'userId'> | null => {
  const slack = slackBindingOf({ state, workspaceId });
  if (slack !== null && slack.config.userId !== '') {
    return slack.config;
  }
  return ownFeedOf({ state, workspaceId })?.person ?? null;
};
