import type { SessionMountView } from '@goodboy/types';
import type { AppState } from '../../../types';
import { mountRequestOf, type MountRequestState, type MountRequestView } from '../mountRowModel';
import { storedRequestOf } from './storedRequestOf';

type BranchRequestState = MountRequestState & Partial<Pick<AppState, 'mountPrLinks'>>;

type Params = {
  readonly state: BranchRequestState;
  readonly view: Pick<SessionMountView, 'id' | 'branch'>;
};

export const branchRequestOf = ({ state, view }: Params): MountRequestView | null => {
  const live = mountRequestOf({ state, mountId: view.id });
  if (live !== null) {
    return live;
  }
  const link = state.mountPrLinks?.[view.id];
  if (link === undefined || link.headBranch !== view.branch) {
    return null;
  }
  return storedRequestOf({ link });
};
