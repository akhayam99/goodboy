import type { SessionId } from '@goodboy/types';
import { selectDockDrawer } from '../../store/slices/drawer/selectDockDrawer';
import type { AppStore } from '../../store/store';
import { browserShownOf } from '../commands/map/browserShownOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly tabId: string;
};

export const selectIsLiveTabOnScreen = ({ state, sessionId, tabId }: Params): boolean => {
  const drawer = selectDockDrawer({ state });
  if (drawer?.kind !== 'browser' || drawer.sessionId === null) {
    return false;
  }
  const { shown, ownerSessionId } = browserShownOf({ state, sessionId: drawer.sessionId });
  return (
    shown !== null &&
    ownerSessionId === sessionId &&
    state.browserLiveTabs[sessionId]?.[shown.tab.id] === tabId
  );
};
