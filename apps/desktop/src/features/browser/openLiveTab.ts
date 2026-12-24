import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { showBrowser } from './showBrowser';

type Params = {
  readonly sessionId: SessionId;
  readonly tabId: string;
};

export const openLiveTab = ({ sessionId, tabId }: Params): void => {
  const state = useAppStore.getState();
  const rowId = Object.entries(state.browserLiveTabs[sessionId] ?? {}).find(
    ([, liveId]) => liveId === tabId,
  )?.[0];
  const isSessionRow = (state.browserSessionTabs[sessionId] ?? []).some((tab) => tab.id === rowId);
  if (rowId !== undefined && isSessionRow) {
    state.activateBrowserTab({ sessionId, tabId: rowId });
  }
  if (rowId !== undefined && !isSessionRow) {
    state.showBrowserPin({ sessionId, tabId: rowId });
  }
  showBrowser({ sessionId });
};
