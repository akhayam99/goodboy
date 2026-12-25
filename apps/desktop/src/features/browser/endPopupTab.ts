import { useAppStore } from '../../store';
import { browserPaneRequests } from './browserPaneRequests';
import { rowOfLiveTab } from './rowOfLiveTab';
import type { BrowserTabEnded } from './types';

type Params = {
  readonly ended: BrowserTabEnded;
};

export const endPopupTab = async ({ ended }: Params): Promise<void> => {
  const { sessionId, tabId: liveId, openerId } = ended;
  browserPaneRequests.ended.add(liveId);
  const state = useAppStore.getState();
  state.forgetBrowserLoad({ tabId: liveId });
  const rowId = rowOfLiveTab({ sessionId, liveId }) ?? liveId;
  const isPin = Object.values(state.browserProjectPins).some((pins) =>
    pins.some((pin) => pin.id === rowId),
  );
  if (isPin) {
    state.unbindBrowserLiveTab({ sessionId, tabId: rowId });
    return;
  }
  await state.closeBrowserTab({
    sessionId,
    tabId: rowId,
    returnToId: rowOfLiveTab({ sessionId, liveId: openerId }),
  });
};
