import type { ProjectId, SessionId } from '@goodboy/types';
import type { BrowserTab } from '../../../store/slices/browser/types';
import type { AppStore } from '../../../store/store';
import { hostOf } from '../../browser/hostOf';
import { pinProjectOf } from '../../browser/pinProjectOf';
import { shownTabOf } from '../../browser/shownTabOf';
import type { ShownTab } from '../../browser/types';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

type LabelParams = {
  readonly tab: BrowserTab;
};

export type BrowserShown = {
  readonly tabs: ReadonlyArray<BrowserTab>;
  readonly pins: ReadonlyArray<BrowserTab>;
  readonly shown: ShownTab | null;
  readonly projectId: ProjectId | null;
  readonly ownerSessionId: SessionId;
  readonly isVisiting: boolean;
};

const NO_TABS: ReadonlyArray<BrowserTab> = [];

export const browserShownOf = ({ state, sessionId }: Params): BrowserShown => {
  const projectId = pinProjectOf({ state, sessionId });
  const tabs = state.browserSessionTabs[sessionId] ?? NO_TABS;
  const pins = projectId === null ? NO_TABS : (state.browserProjectPins[projectId] ?? NO_TABS);
  const visit = state.browserVisitedTab[sessionId] ?? null;
  const visitedTab =
    visit === null || visit.end !== null
      ? null
      : (state.browserSessionTabs[visit.ownerSessionId] ?? NO_TABS).find(
          (tab) => tab.id === visit.tabId,
        );
  if (visit !== null && visitedTab !== null && visitedTab !== undefined) {
    return {
      tabs,
      pins,
      projectId,
      ownerSessionId: visit.ownerSessionId,
      isVisiting: true,
      shown: { tab: visitedTab, isPin: false },
    };
  }
  return {
    tabs,
    pins,
    projectId,
    ownerSessionId: sessionId,
    isVisiting: false,
    shown: shownTabOf({
      tabs,
      pins,
      activeId: state.browserActiveTab[sessionId] ?? null,
      pinId: state.browserShownPin[sessionId] ?? null,
    }),
  };
};

export const browserTabLabelOf = ({ tab }: LabelParams): string =>
  tab.title === '' ? hostOf({ url: tab.url }) : tab.title;
