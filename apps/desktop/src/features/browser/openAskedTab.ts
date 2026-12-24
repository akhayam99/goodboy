import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { pendingAsksOf } from '../../store/slices/browser-lend/pendingAsksOf';
import { showBrowser } from './showBrowser';

type Params = {
  readonly sessionId: SessionId;
};

export const openAskedTab = ({ sessionId }: Params): void => {
  const state = useAppStore.getState();
  const [pending] = pendingAsksOf({ lends: state.browserLends[sessionId] });
  if (pending !== undefined) {
    const rowId = Object.entries(state.browserLiveTabs[sessionId] ?? {}).find(
      ([, liveId]) => liveId === pending.tabId,
    )?.[0];
    const isSessionRow = (state.browserSessionTabs[sessionId] ?? []).some(
      (tab) => tab.id === rowId,
    );
    if (rowId !== undefined && isSessionRow) {
      state.activateBrowserTab({ sessionId, tabId: rowId });
    }
    if (rowId !== undefined && !isSessionRow) {
      state.showBrowserPin({ sessionId, tabId: rowId });
    }
  }
  showBrowser({ sessionId });
};
