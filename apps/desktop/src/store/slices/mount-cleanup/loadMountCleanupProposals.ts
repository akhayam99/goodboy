import type { MountCleanupProposal, SessionId, SessionMountView } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import { loadMountViews } from '../project-mounts/mountViews';
import { sessionById } from '../sessions/sessionIndex';
import { listCleanupProposals } from './cleanupProposals';

type Params = {
  readonly sessionId: SessionId;
};

type OfferParams = {
  readonly proposal: MountCleanupProposal;
  readonly views: ReadonlyArray<SessionMountView>;
  readonly isActive: boolean;
};

const isStillOffered = ({ proposal, views, isActive }: OfferParams): boolean => {
  if (proposal.reason === 'archive' && isActive) {
    return false;
  }
  return views.some(
    (view) =>
      view.id === proposal.mountId &&
      view.branch === proposal.branch &&
      view.worktreePath === proposal.worktreePath,
  );
};

export const loadMountCleanupProposals = ({ set, get }: SliceDeps) => {
  const load = async ({ sessionId }: Params): Promise<ReadonlyArray<MountCleanupProposal>> => {
    const held = get().mountCleanupProposals[sessionId];
    const [saved, views] = await Promise.all([
      listCleanupProposals({ sessionId }),
      loadMountViews({ get, sessionId }),
    ]);
    if (get().mountCleanupProposals[sessionId] !== held) {
      return load({ sessionId });
    }
    const isActive = sessionById(get().sessions, sessionId) !== undefined;
    const proposals = saved.filter((proposal) => isStillOffered({ proposal, views, isActive }));
    set((state) => ({
      mountCleanupProposals: { ...state.mountCleanupProposals, [sessionId]: proposals },
    }));
    return proposals;
  };
  return load;
};
