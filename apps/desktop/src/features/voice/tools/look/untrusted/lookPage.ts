import type { SessionId } from '@goodboy/types';
import { browserShownOf } from '../../../../commands/map/browserShownOf';
import type { AppStore } from '../../../../../store/store';
import { notAvailableOf } from './notAvailableOf';
import { untrustedCache } from './untrustedCache';
import type { UntrustedRead } from './untrustedRead';
import { warmPage } from './warmPage';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly now: number;
};

const SOURCE = 'browser page';

export const lookPage = ({ state, sessionId, now }: Params): UntrustedRead => {
  if (sessionId === null) {
    return notAvailableOf({ source: SOURCE, reason: 'No session is in front.' });
  }
  const { shown } = browserShownOf({ state, sessionId });
  if (shown === null) {
    return notAvailableOf({ source: SOURCE, reason: 'No browser tab is open.' });
  }
  const url = shown.tab.url;
  const protocol = url.slice(0, url.indexOf(':') + 1).toLowerCase();
  if (protocol !== 'http:' && protocol !== 'https:') {
    return notAvailableOf({ source: SOURCE, reason: "The browser isn't on a web page." });
  }
  const tabId = state.browserLiveTabs[sessionId]?.[shown.tab.id];
  if (tabId === undefined) {
    return notAvailableOf({ source: SOURCE, reason: "That browser tab isn't loaded." });
  }
  const key = `page:${sessionId}`;
  const cached = untrustedCache.get({ key, stamp: url, now });
  if (cached !== null) {
    return cached;
  }
  if (!untrustedCache.isLoading({ key })) {
    void warmPage({ key, sessionId, tabId, url, now });
  }
  return notAvailableOf({
    source: SOURCE,
    reason: 'Reading the page now. Look again in a moment.',
  });
};
