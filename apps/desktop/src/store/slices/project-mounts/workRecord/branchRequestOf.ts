import type { SessionMountView } from '@goodboy/types';
import type { AppState } from '../../../types';
import { mountRequestOf, type MountRequestState, type MountRequestView } from '../mountRowModel';
import { branchLinkOf } from './branchLinkOf';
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
  const link = branchLinkOf({ links: state.mountPrLinks, view });
  return link === null ? null : storedRequestOf({ link });
};
