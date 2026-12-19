import type { BrowserRecordsCleared } from './types';

type Params = {
  readonly cleared: BrowserRecordsCleared;
  readonly workspace: string;
};

const SITE_LIST = new Intl.ListFormat('en', { type: 'conjunction' });

export const recordsClearedText = ({ cleared, workspace }: Params): string => {
  const sites = SITE_LIST.format(cleared.names);
  const line = `Cleared the data of ${sites} in ${workspace}.`;
  if (cleared.wasReloaded) {
    return `${line} This tab reloaded without cache.`;
  }
  return `${line} Tabs on it keep their page until you reload them.`;
};
