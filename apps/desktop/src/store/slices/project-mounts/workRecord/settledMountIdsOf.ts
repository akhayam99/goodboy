import type { MountId, SessionId } from '@goodboy/types';
import { sessionMountViews, type MountRowState } from '../mountRowModel';
import { branchRequestOf } from './branchRequestOf';

type Params = {
  readonly state: Pick<
    MountRowState,
    'mountGithub' | 'mountRequests' | 'sessionMounts' | 'sessionProjectMounts' | 'mountPrLinks'
  >;
  readonly sessionId: SessionId;
  readonly isMergedOnly?: boolean;
};

export const settledMountIdsOf = ({
  state,
  sessionId,
  isMergedOnly = false,
}: Params): ReadonlyArray<MountId> =>
  sessionMountViews({ state, sessionId }).flatMap((view) => {
    const request = branchRequestOf({ state, view });
    const isSettled = request?.state === 'merged' || (!isMergedOnly && request?.state === 'closed');
    return isSettled ? [view.id] : [];
  });
