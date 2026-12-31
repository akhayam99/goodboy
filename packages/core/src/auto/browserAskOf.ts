import { isRecord } from '@goodboy/types/helpers';
import type { BrowserStart } from './browserStartOf';
import { browserCoverOf, type BrowserCover } from './browserCoverOf';

type Params = {
  readonly request: Readonly<Record<string, unknown>>;
};

export type BrowserAsk = BrowserStart &
  Readonly<{ tabId: string | null; isRestarted: boolean; cover?: BrowserCover }>;

export const browserAskOf = ({ request }: Params): BrowserAsk | null => {
  const stored = request['browser'];
  if (!isRecord(stored)) {
    return null;
  }
  const { url, site, tabId } = stored;
  if (typeof url !== 'string' || typeof site !== 'string') {
    return null;
  }
  const cover = browserCoverOf({ value: stored['cover'] });
  return {
    url,
    site,
    tabId: typeof tabId === 'string' ? tabId : null,
    isRestarted: stored['isRestarted'] === true,
    ...(cover !== null && { cover }),
  };
};
