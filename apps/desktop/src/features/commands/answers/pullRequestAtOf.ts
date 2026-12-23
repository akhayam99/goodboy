import type { MountId, SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { pullRequestTargetOf } from '../map/pullRequestTargetOf';
import type { PullRequestRef } from '../resolvedArgs';
import { pullRequestReadAt, type PullRequestReadAt } from './pullRequestReadAt';

type Params = {
  readonly state: AppStore;
  readonly pullRequest: PullRequestRef;
};

export type PullRequestAt = PullRequestReadAt & {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
};

export const pullRequestAtOf = ({ state, pullRequest }: Params): PullRequestAt | null => {
  const target = pullRequestTargetOf({ state, pr: pullRequest });
  if (target === null) {
    return null;
  }
  const { sessionId } = target;
  const mountId = target.mountId ?? null;
  const found = pullRequestReadAt({ state, sessionId, mountId, number: pullRequest.number });
  return found === null ? null : { sessionId, mountId, ...found };
};
