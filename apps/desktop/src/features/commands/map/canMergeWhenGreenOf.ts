import type { AppStore } from '../../../store/store';
import { PULL_REQUEST_KIND } from '../../actions/kinds/pullRequest';
import type { PullRequestRef } from '../resolvedArgs';
import { pullRequestTargetOf } from './pullRequestTargetOf';

type Params = {
  readonly state: AppStore;
  readonly pr: PullRequestRef;
};

export const canMergeWhenGreenOf = ({ state, pr }: Params): boolean => {
  const target = pullRequestTargetOf({ state, pr });
  const facts = target === null ? null : PULL_REQUEST_KIND.facts({ state, target });
  const action = PULL_REQUEST_KIND.actions.find(
    (candidate) => candidate.id === 'pullRequest.mergeWhenGreen',
  );
  return facts !== null && action !== undefined && action.when({ facts });
};
