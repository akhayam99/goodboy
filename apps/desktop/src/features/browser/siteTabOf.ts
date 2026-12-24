import type { BrowserTab } from '../../store/slices/browser/types';
import { originOf } from './originOf';
import { tabForAddress } from './tabForAddress';

type Params = {
  readonly tabs: ReadonlyArray<BrowserTab>;
  readonly activeTabId: string | null;
  readonly url: string;
  readonly site: string;
};

export const siteTabOf = ({ tabs, activeTabId, url, site }: Params): BrowserTab | null => {
  const active = tabs.filter((tab) => tab.id === activeTabId);
  const isWholeSite = url === `${site}/`;
  if (isWholeSite && active.some((tab) => originOf({ url: tab.url }) === site)) {
    return active[0] ?? null;
  }
  return tabForAddress({ tabs: [...active, ...tabs], url });
};
