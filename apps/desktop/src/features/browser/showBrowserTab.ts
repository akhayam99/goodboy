import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { selectDockDrawer } from '../../store/slices/drawer/selectDockDrawer';
import { browserPaneRequests } from './browserPaneRequests';
import { browserWorkspaceOf } from './browserWorkspaceOf';
import { showBrowser } from './showBrowser';

type Params = {
  readonly sessionId: SessionId;
  readonly tabId: string;
  readonly canVisit?: boolean;
};

type HostParams = {
  readonly sessionId: SessionId;
};

const visitHostOf = ({ sessionId }: HostParams): SessionId | null => {
  const drawer = selectDockDrawer({ state: useAppStore.getState() });
  if (drawer?.kind !== 'browser' || drawer.sessionId == null || drawer.sessionId === sessionId) {
    return null;
  }
  const hostId = drawer.sessionId;
  const workspaceId = browserWorkspaceOf({ sessionId });
  if (workspaceId === null || workspaceId !== browserWorkspaceOf({ sessionId: hostId })) {
    return null;
  }
  return hostId;
};

export const showBrowserTab = ({ sessionId, tabId, canVisit = true }: Params): void => {
  const hostSessionId = canVisit ? visitHostOf({ sessionId }) : null;
  if (hostSessionId !== null) {
    browserPaneRequests.opens.cancel({
      key: browserPaneRequests.openKey({ sessionId: hostSessionId }),
    });
    const state = useAppStore.getState();
    const isVisiting = state.visitBrowserTab({
      hostSessionId,
      ownerSessionId: sessionId,
      tabId,
    });
    if (isVisiting) {
      state.endBrowserDraft({ sessionId: hostSessionId });
    }
    return;
  }
  browserPaneRequests.opens.cancel({ key: browserPaneRequests.openKey({ sessionId }) });
  showBrowser({ sessionId });
  const state = useAppStore.getState();
  state.activateBrowserTab({ sessionId, tabId });
  state.endBrowserDraft({ sessionId });
};
