import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { openBeside } from './openBeside';
import { showBrowserTab } from './showBrowserTab';
import { siteTabOf } from './siteTabOf';
import { wakeTab } from './wakeTab';

type Params = {
  readonly sessionId: SessionId;
  readonly url: string;
  readonly site: string;
};

const FALLBACK_BOUNDS = { x: 0, y: 0, width: 1, height: 1 };
const NOT_OPENED = 'tab-gone';

export const openSiteTab = async ({ sessionId, url, site }: Params): Promise<string> => {
  if (useAppStore.getState().browserSessionTabs[sessionId] === undefined) {
    await useAppStore.getState().loadBrowserSessionTabs({ sessionId });
  }
  const before = useAppStore.getState();
  const known = siteTabOf({
    tabs: before.browserSessionTabs[sessionId] ?? [],
    activeTabId: before.browserActiveTab[sessionId] ?? null,
    url,
    site,
  });
  if (known !== null) {
    showBrowserTab({ sessionId, tabId: known.id });
    const liveId = await wakeTab({ sessionId, tab: known, bounds: FALLBACK_BOUNDS });
    if (liveId === null) {
      throw new Error(NOT_OPENED);
    }
    return liveId;
  }
  const outcome = await openBeside({
    sessionId,
    target: { kind: 'web', url },
    shouldReport: false,
  });
  const after = useAppStore.getState();
  const opened = after.browserActiveTab[sessionId] ?? null;
  const liveId = opened === null ? undefined : after.browserLiveTabs[sessionId]?.[opened];
  if (outcome !== 'opened' || liveId === undefined) {
    throw new Error(NOT_OPENED);
  }
  return liveId;
};
