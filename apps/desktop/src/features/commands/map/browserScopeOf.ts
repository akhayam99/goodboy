import type { SessionId } from '@goodboy/types';
import { workspaceBrowserScope } from '../../../store/slices/browser/workspaceBrowserScope';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly session?: SessionId | undefined;
};

export const browserScopeOf = ({ state, session }: Params): SessionId | null => {
  const isBehindAPage = session === state.currentSessionId && state.appStudio !== null;
  if (session !== undefined && !isBehindAPage) {
    return session;
  }
  const panel = selectGridTool({ state, kind: 'browser' });
  if (panel !== null && panel.sessionId !== null) {
    return panel.sessionId;
  }
  if (panel === null && state.currentSessionId !== null && state.appStudio === null) {
    return state.currentSessionId;
  }
  return state.currentWorkspaceId === null
    ? null
    : workspaceBrowserScope({ workspaceId: state.currentWorkspaceId });
};
