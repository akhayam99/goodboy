import type { SliceDeps } from '../../slice-types';
import type { LoadMailParams } from './types';

type Params = Pick<SliceDeps, 'set'> &
  Pick<LoadMailParams, 'workspaceId'> & { readonly isSlow: boolean };

export const setMailSlow = ({ set, workspaceId, isSlow }: Params): void =>
  set((state) => ({ mailSlow: { ...state.mailSlow, [workspaceId]: isSlow } }));
