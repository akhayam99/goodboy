import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { OPEN_THREAD_LINES } from './OPEN_THREAD_LINES';
import { slackBindingOf } from './slackBindingOf';

type Params = {
  readonly state: Pick<AppStore, 'workspaceIntegrations' | 'teamFeeds'>;
  readonly workspaceId: WorkspaceId | null;
};

const { noWorkspace, notConnected, notRead } = OPEN_THREAD_LINES;

export const noThreadsReasonOf = ({ state, workspaceId }: Params): string | null => {
  if (workspaceId === null) {
    return noWorkspace;
  }
  if (state.workspaceIntegrations[workspaceId] === undefined) {
    return notRead;
  }
  if (slackBindingOf({ state, workspaceId }) === null) {
    return notConnected;
  }
  return state.teamFeeds[workspaceId] === undefined ? notRead : null;
};
