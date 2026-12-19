import type { SessionId } from '@goodboy/types';
import type { BrowserTab } from '../../../store/slices/browser/types';
import type { BrowserLend } from '../../../store/slices/browser-lend/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly ownerSessionId: SessionId;
  readonly tab: BrowserTab;
};

export type BrowserLendTarget = {
  readonly liveId: string | null;
  readonly lend: BrowserLend | null;
};

export const browserLendOf = ({ state, ownerSessionId, tab }: Params): BrowserLendTarget => {
  const liveId = state.browserLiveTabs[ownerSessionId]?.[tab.id] ?? null;
  return {
    liveId,
    lend: liveId === null ? null : (state.browserLends[ownerSessionId]?.[liveId] ?? null),
  };
};
