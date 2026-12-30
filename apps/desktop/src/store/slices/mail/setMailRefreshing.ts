import type { SliceDeps } from '../../slice-types';
import type { LoadMailParams } from './types';

type Params = Pick<SliceDeps, 'set'> &
  Pick<LoadMailParams, 'workspaceId'> & { readonly isRefreshing: boolean };

export const setMailRefreshing = ({ set, workspaceId, isRefreshing }: Params): void =>
  set((state) => ({
    mailRefreshing: { ...state.mailRefreshing, [workspaceId]: isRefreshing },
  }));
