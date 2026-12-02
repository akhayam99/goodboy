import type { BitbucketPrVote } from './bitbucketPrVote';

type Params = {
  readonly canAct: boolean;
  readonly isBusy: boolean;
  readonly requiresIdentity: boolean;
  readonly vote: BitbucketPrVote;
};

export const prActionBlockReason = ({
  canAct,
  isBusy,
  requiresIdentity,
  vote,
}: Params): string | null => {
  if (!canAct) {
    return "This pull request is still loading from Bitbucket, so it can't be changed yet";
  }
  if (isBusy) {
    return 'Another action on this pull request is still running';
  }
  if (requiresIdentity && vote === 'unknown') {
    return 'Reconnect Bitbucket to record which account is yours in this workspace';
  }
  return null;
};
