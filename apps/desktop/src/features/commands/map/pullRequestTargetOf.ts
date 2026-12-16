import type { AppStore } from '../../../store/store';
import type { PullRequestActionTarget } from '../../actions/types';
import type { PullRequestRef } from '../resolvedArgs';
import { pullRequestSessionOf } from './pullRequestSessionOf';

type Params = {
  readonly state: AppStore;
  readonly pr: PullRequestRef;
};

export const pullRequestTargetOf = ({ state, pr }: Params): PullRequestActionTarget | null => {
  const holder = pullRequestSessionOf({ state, pr });
  return holder === null
    ? null
    : { kind: 'pullRequest', sessionId: holder.sessionId, mountId: null, prNumber: pr.number };
};
