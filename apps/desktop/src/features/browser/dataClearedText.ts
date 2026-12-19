import type { BrowserDataCleared } from './types';

type Params = {
  readonly cleared: BrowserDataCleared;
  readonly workspace: string;
};

type SiteParams = {
  readonly name: string;
};

type ClearedParams = {
  readonly cleared: BrowserDataCleared;
};

const SITE_LIST = new Intl.ListFormat('en', { type: 'conjunction' });
const DEV_BUILD = "Dev build: this cleared the dev build's own store, not the installed app's.";

const siteNameOf = ({ name }: SiteParams): string =>
  name === 'localhost' ? 'localhost, every port,' : name;

const sitesOf = ({ cleared }: ClearedParams): string =>
  SITE_LIST.format(cleared.names.map((name) => siteNameOf({ name })));

const reloadedText = ({ cleared }: ClearedParams): string => {
  if (cleared.reopened === 0) {
    return '';
  }
  const tabs = cleared.reopened === 1 ? 'The open tab' : `The ${cleared.reopened} open tabs`;
  return ` ${tabs} reloaded signed out.`;
};

const siteText = ({ cleared, workspace }: Params): string => {
  const sites = sitesOf({ cleared });
  if (cleared.removed === 0) {
    return `Nothing left to clear for ${sites} in ${workspace}.`;
  }
  return `Cleared the data of ${sites} in ${workspace}.`;
};

const everythingText = ({ cleared, workspace }: Params): string => {
  if (cleared.removed === null) {
    return `Cleared the data of every site in ${workspace}.`;
  }
  if (cleared.removed === 0) {
    return `Nothing left to clear in ${workspace}.`;
  }
  return `Cleared the data of every site in ${workspace} (${cleared.removed}).${reloadedText({ cleared })}`;
};

export const dataClearedText = ({ cleared, workspace }: Params): string => {
  const line =
    cleared.scope === 'site'
      ? siteText({ cleared, workspace })
      : everythingText({ cleared, workspace });
  return cleared.isDevBuild ? `${line} ${DEV_BUILD}` : line;
};
