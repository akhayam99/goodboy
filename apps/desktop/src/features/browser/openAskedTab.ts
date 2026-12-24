import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { pendingAsksOf } from '../../store/slices/browser-lend/pendingAsksOf';
import { openLiveTab } from './openLiveTab';
import { showBrowser } from './showBrowser';

type Params = {
  readonly sessionId: SessionId;
};

export const openAskedTab = ({ sessionId }: Params): void => {
  const [pending] = pendingAsksOf({ lends: useAppStore.getState().browserLends[sessionId] });
  if (pending === undefined) {
    showBrowser({ sessionId });
    return;
  }
  openLiveTab({ sessionId, tabId: pending.tabId });
};
