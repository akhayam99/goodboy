import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import type { BrowserTab } from '../../store/slices/browser/types';
import { homeFolder } from '../../shared/lib/homeFolder';
import { isOffered } from '../../shared/platform/isOffered';
import { OPEN_FAILED } from '../../store/slices/notifications/errorRecovery';
import { browserPaneRequests } from './browserPaneRequests';
import { fileKeyOf } from './fileKeyOf';
import { hostOf } from './hostOf';
import { isFileAddress } from './isFileAddress';
import { openInYourBrowser } from './openInYourBrowser';
import { openPage } from './openPage';
import { showBrowser } from './showBrowser';
import { showBrowserTab } from './showBrowserTab';
import { tabForAddress } from './tabForAddress';
import type { BrowserTarget, OpenOutcome } from './types';

type Params = {
  readonly sessionId: SessionId;
  readonly target: BrowserTarget;
  readonly shouldReport?: boolean;
};

type MatchParams = {
  readonly tabs: ReadonlyArray<BrowserTab>;
  readonly target: BrowserTarget;
  readonly home: string | null;
};

type HomeParams = {
  readonly target: BrowserTarget;
};

const FALLBACK_BOUNDS = { x: 0, y: 0, width: 1, height: 1 };

const homeFor = ({ target }: HomeParams): Promise<string | null> =>
  target.kind === 'local' ? homeFolder() : Promise.resolve(null);

const tabForTarget = ({ tabs, target, home }: MatchParams): BrowserTab | null => {
  if (target.kind === 'web') {
    return tabForAddress({ tabs, url: target.url });
  }
  const key = fileKeyOf({ path: target.path, home });
  return (
    tabs.find(
      (tab) => isFileAddress({ url: tab.url }) && fileKeyOf({ path: tab.url, home }) === key,
    ) ?? null
  );
};

export const openBeside = async ({
  sessionId,
  target,
  shouldReport = true,
}: Params): Promise<OpenOutcome> => {
  if (!isOffered({ thing: 'browserPane' })) {
    if (target.kind !== 'web') {
      return 'failed';
    }
    await openInYourBrowser({ url: target.url });
    return 'opened';
  }
  const claimed = browserPaneRequests.opens.claim({
    key: browserPaneRequests.openKey({ sessionId }),
  });
  showBrowser({ sessionId });
  try {
    if (useAppStore.getState().browserSessionTabs[sessionId] === undefined) {
      await useAppStore.getState().loadBrowserSessionTabs({ sessionId });
    }
    const home = await homeFor({ target });
    if (!claimed.isCurrent()) {
      return 'stale';
    }
    const tabs = useAppStore.getState().browserSessionTabs[sessionId] ?? [];
    const known = tabForTarget({ tabs, target, home });
    if (known !== null) {
      showBrowserTab({ sessionId, tabId: known.id });
      return 'opened';
    }
    const outcome = await openPage({ sessionId, target, bounds: FALLBACK_BOUNDS });
    if (outcome === 'opened') {
      useAppStore.getState().endBrowserDraft({ sessionId });
    }
    if (outcome === 'failed' && !shouldReport) {
      throw new Error('The page did not open');
    }
    return outcome;
  } catch (error) {
    if (!shouldReport) {
      throw error;
    }
    const name = target.kind === 'web' ? hostOf({ url: target.url }) : target.path;
    await useAppStore.getState().reportError({
      recovery: OPEN_FAILED,
      title: `Couldn't open ${name}`,
      error,
      sessionId,
    });
    return 'failed';
  }
};
