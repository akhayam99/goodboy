import type { SessionId } from '@goodboy/types';
import type { BrowserTab } from '../../../store/slices/browser/types';
import type { AppStore } from '../../../store/store';
import { browserScopeOf } from './browserScopeOf';
import { browserShownOf } from './browserShownOf';

type Params = {
  readonly state: AppStore;
  readonly session?: SessionId | undefined;
};

type BrowserLiveTab = {
  readonly tab: BrowserTab;
  readonly liveId: string | null;
  readonly ownerSessionId: SessionId;
};

export const browserLiveTabOf = ({ state, session }: Params): BrowserLiveTab | null => {
  const scope = browserScopeOf({ state, session });
  if (scope === null) {
    return null;
  }
  const { shown, ownerSessionId } = browserShownOf({ state, sessionId: scope });
  return shown === null
    ? null
    : {
        tab: shown.tab,
        liveId: state.browserLiveTabs[ownerSessionId]?.[shown.tab.id] ?? null,
        ownerSessionId,
      };
};
