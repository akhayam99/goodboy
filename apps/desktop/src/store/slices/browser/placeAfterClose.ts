import type { SessionId } from '@goodboy/types';
import { neighborAfterClose } from './neighborAfterClose';
import type { BrowserState } from './state';

type Place = Pick<BrowserState, 'browserActiveTab' | 'browserShownPin'>;

type Params = {
  readonly state: Place & Pick<BrowserState, 'browserSessionTabs' | 'browserProjectPins'>;
  readonly sessionId: SessionId;
  readonly tabId: string;
  readonly returnToId: string | null;
};

export const placeAfterClose = ({ state, sessionId, tabId, returnToId }: Params): Place => {
  const { browserActiveTab, browserShownPin } = state;
  if (browserActiveTab[sessionId] !== tabId) {
    return { browserActiveTab, browserShownPin };
  }
  const tabs = state.browserSessionTabs[sessionId] ?? [];
  if (returnToId !== null && tabs.some((tab) => tab.id === returnToId)) {
    return {
      browserActiveTab: { ...browserActiveTab, [sessionId]: returnToId },
      browserShownPin,
    };
  }
  const isPin = Object.values(state.browserProjectPins).some((pins) =>
    pins.some((pin) => pin.id === returnToId),
  );
  return {
    browserActiveTab: { ...browserActiveTab, [sessionId]: neighborAfterClose({ tabs, tabId }) },
    browserShownPin:
      isPin && browserShownPin[sessionId] == null
        ? { ...browserShownPin, [sessionId]: returnToId }
        : browserShownPin,
  };
};
