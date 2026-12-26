import { isLoopbackHost } from './isLoopbackHost';
import { isSignInAddress } from './isSignInAddress';
import { isSignInEntry } from './isSignInEntry';
import { requestUrlOf } from './requestUrlOf';
import { siteHostOf } from './siteHostOf';
import { siteKeyOf } from './siteKeyOf';
import type { BrowserConsoleEntry } from './types';

type Params = {
  readonly entry: BrowserConsoleEntry;
  readonly pageUrl: string;
};

const REFUSED: ReadonlySet<number> = new Set([401, 403]);

export const isSignInRefused = ({ entry, pageUrl }: Params): boolean => {
  const pageHost = siteHostOf({ url: pageUrl });
  if (pageHost === null) {
    return false;
  }
  if (isLoopbackHost({ host: pageHost })) {
    return isSignInEntry({ entry });
  }
  if (entry.kind !== 'network' || entry.status === null) {
    return false;
  }
  const url = requestUrlOf({ entry, pageUrl });
  const host = siteHostOf({ url });
  if (host === null || siteKeyOf({ host }) !== siteKeyOf({ host: pageHost })) {
    return false;
  }
  if (entry.network?.type === 'doc') {
    return entry.status === 401;
  }
  return REFUSED.has(entry.status) && isSignInAddress({ url });
};
