import type { MountCleanupProposal } from '@goodboy/types';
import type { MountRequestView } from '../project-mounts/mountRowModel';

type Params = {
  readonly proposal: MountCleanupProposal;
  readonly request: Pick<MountRequestView, 'provider' | 'number' | 'state'> | null;
};

export const isOfferOutdated = ({ proposal, request }: Params): boolean => {
  const merged = proposal.request;
  if (proposal.reason !== 'merge_cleanup' || merged === null || request === null) {
    return false;
  }
  const isSameRequest = request.provider === merged.provider && request.number === merged.prNumber;
  return !isSameRequest || request.state !== 'merged';
};
