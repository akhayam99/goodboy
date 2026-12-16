import type { AppStore } from '../../../store/store';
import { pullRequestEntries } from '../resolve/entries/pullRequestEntries';
import { shortRepoOf } from '../resolve/shortRepoOf';
import type { PullRequestRef } from '../resolvedArgs';
import { pullRequestSessionOf } from './pullRequestSessionOf';

type Params = {
  readonly state: AppStore;
  readonly pr: PullRequestRef;
};

const isShortShared = ({ state, pr }: Params): boolean => {
  const short = shortRepoOf({ repo: pr.repo });
  return pullRequestEntries({ state }).some(
    ({ value }) =>
      typeof value === 'object' &&
      value.number === pr.number &&
      value.repo !== pr.repo &&
      shortRepoOf({ repo: value.repo }) === short,
  );
};

export const pullRequestLabelOf = ({ state, pr }: Params): string => {
  const title = pullRequestSessionOf({ state, pr })?.found.title ?? '';
  const repo = isShortShared({ state, pr }) ? pr.repo : shortRepoOf({ repo: pr.repo });
  const key = `${repo}#${pr.number}`;
  return title === '' ? key : `${key} ${title}`;
};
