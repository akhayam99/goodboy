import type { AppStore } from '../../../store/store';
import { PULL_REQUEST_KIND } from '../../actions/kinds/pullRequest';
import type { PullRequestRef } from '../resolvedArgs';
import { pullRequestTargetOf } from './pullRequestTargetOf';

type Params = {
  readonly state: AppStore;
  readonly pr: PullRequestRef;
};

export const pullRequestHeadOf = ({ state, pr }: Params): string => {
  const target = pullRequestTargetOf({ state, pr });
  return target === null ? '' : (PULL_REQUEST_KIND.facts({ state, target })?.pr?.headSha ?? '');
};
