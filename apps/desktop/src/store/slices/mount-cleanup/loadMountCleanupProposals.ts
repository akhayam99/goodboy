import type { MountCleanupProposal, SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import { listCleanupProposals } from './cleanupProposals';

type Params = {
  readonly sessionId: SessionId;
};

export const loadMountCleanupProposals = ({ set }: SliceDeps) => {
  return async ({ sessionId }: Params): Promise<ReadonlyArray<MountCleanupProposal>> => {
    const proposals = await listCleanupProposals({ sessionId });
    set((state) => ({
      mountCleanupProposals: { ...state.mountCleanupProposals, [sessionId]: proposals },
    }));
    return proposals;
  };
};
