import type { MountId, PullRequestHost, SessionId } from '@goodboy/types';
import { requestHostOf } from '../../store/slices/review-source/requestHostOf';
import type { AppState } from '../../store/types';

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

export const readHostOf = ({ state, sessionId, mountId }: Params): PullRequestHost => {
  const request = state.mountRequests?.[mountId];
  if (request !== undefined) {
    return request.kind;
  }
  return requestHostOf({ state, sessionId, mountId });
};
