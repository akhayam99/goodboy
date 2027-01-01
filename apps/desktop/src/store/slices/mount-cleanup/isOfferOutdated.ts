import type { MountCleanupProposal, MountPullRequestIdentity } from '@goodboy/types';
import type { MountRequestView } from '../project-mounts/mountRowModel';
import { requestHost } from '../project-mounts/mountRequests';

type OfferRequest = Pick<MountPullRequestIdentity, 'provider' | 'prNumber'> &
  Partial<MountPullRequestIdentity>;

type BranchRequest = Pick<MountRequestView, 'provider' | 'identity' | 'number' | 'state' | 'url'>;

type Params = {
  readonly proposal: Pick<MountCleanupProposal, 'reason'> & {
    readonly request: OfferRequest | null;
  };
  readonly request: BranchRequest | null;
};

type RepositoryParams = {
  readonly merged: OfferRequest;
  readonly request: BranchRequest;
};

const isSameRepository = ({ merged, request }: RepositoryParams): boolean => {
  const { identity, url } = request;
  if (identity === null || merged.host === undefined || merged.repoSlug === undefined) {
    return true;
  }
  return (
    requestHost({ url, fallback: identity.host }) === merged.host &&
    identity.repoSlug === merged.repoSlug
  );
};

export const isOfferOutdated = ({ proposal, request }: Params): boolean => {
  const merged = proposal.request;
  if (proposal.reason !== 'merge_cleanup' || merged === null || request === null) {
    return false;
  }
  const isSameRequest =
    request.provider === merged.provider &&
    request.number === merged.prNumber &&
    isSameRepository({ merged, request });
  return !isSameRequest || request.state !== 'merged';
};
