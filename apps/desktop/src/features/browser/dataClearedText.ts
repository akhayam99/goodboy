import type { BrowserDataCleared } from './types';

type Params = {
  readonly cleared: BrowserDataCleared;
};

const SITE_LIST = new Intl.ListFormat('en', { type: 'conjunction' });
const DEV_BUILD = "Dev build: this clears the dev build's own store, not the installed app's.";

const countText = ({ cleared }: Params): string => {
  if (cleared.removed === null) {
    return 'Cleared browser data for this workspace.';
  }
  if (cleared.scope === 'site') {
    const sites = SITE_LIST.format(cleared.names);
    return cleared.removed === 0
      ? `Nothing left to clear for ${sites}.`
      : `Removed the data of ${sites}.`;
  }
  if (cleared.removed === 0) {
    return 'Nothing left to clear.';
  }
  return `Removed the data of ${cleared.removed} ${cleared.removed === 1 ? 'site' : 'sites'}.`;
};

const reopenedText = ({ cleared }: Params): string => {
  if (cleared.reopened === 0) {
    return '';
  }
  return ` ${cleared.reopened} ${cleared.reopened === 1 ? 'tab' : 'tabs'} closed and reopened.`;
};

export const dataClearedText = ({ cleared }: Params): string => {
  const line = `${countText({ cleared })}${reopenedText({ cleared })}`;
  return cleared.isDevBuild ? `${line} ${DEV_BUILD}` : line;
};
