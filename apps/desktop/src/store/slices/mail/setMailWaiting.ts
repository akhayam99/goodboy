import type { SliceDeps } from '../../slice-types';
import type { SetMailWaitingParams } from './types';

export const setMailWaiting =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  ({ workspaceId, count }: SetMailWaitingParams): void =>
    set((state) => ({ mailWaiting: { ...state.mailWaiting, [workspaceId]: count } }));
