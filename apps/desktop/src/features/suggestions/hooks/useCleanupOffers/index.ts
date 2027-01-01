import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { MountCleanupProposal, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { isOfferOutdated } from '../../../../store/slices/mount-cleanup/isOfferOutdated';
import { branchRequestOf } from '../../../../store/slices/project-mounts/workRecord/branchRequestOf';

type Params = {
  readonly sessionId: SessionId;
};

export type CleanupOffer = MountCleanupProposal & { readonly isOutdated: boolean };

export const useCleanupOffers = ({ sessionId }: Params): ReadonlyArray<CleanupOffer> => {
  const proposals = useAppStore((state) => state.mountCleanupProposals[sessionId] ?? EMPTY_ARRAY);
  const outdatedIds = useAppStore(
    useShallow((state) =>
      proposals
        .filter((proposal) =>
          isOfferOutdated({
            proposal,
            request: branchRequestOf({
              state,
              view: { id: proposal.mountId, branch: proposal.branch },
            }),
          }),
        )
        .map((proposal) => proposal.requestId),
    ),
  );
  return useMemo(
    () =>
      proposals.map((proposal) => ({
        ...proposal,
        isOutdated: outdatedIds.includes(proposal.requestId),
      })),
    [outdatedIds, proposals],
  );
};
