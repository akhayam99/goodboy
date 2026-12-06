import type { MountId, SessionId } from '@goodboy/types';
import { mountRequestOf, sessionMountViews, type MountRowState } from '../mountRowModel';
import { storedRequestOf } from './storedRequestOf';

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
    const storedLink = state.mountPrLinks?.[view.id];
    const request =
      mountRequestOf({ state, mountId: view.id }) ??
      (storedLink === undefined ? null : storedRequestOf({ link: storedLink }));
    const isSettled = request?.state === 'merged' || (!isMergedOnly && request?.state === 'closed');
    return isSettled ? [view.id] : [];
  });
