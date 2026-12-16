import type { AppStore } from '../../../store/store';
import type { PullRequestRef } from '../resolvedArgs';
import { pullRequestSessionOf } from './pullRequestSessionOf';

type Params = {
  readonly state: AppStore;
  readonly pr: PullRequestRef;
};

export const pullRequestLabelOf = ({ state, pr }: Params): string => {
  const title = pullRequestSessionOf({ state, pr })?.found.title ?? '';
  const key = `${pr.repo}#${pr.number}`;
  return title === '' ? key : `${key} ${title}`;
};
