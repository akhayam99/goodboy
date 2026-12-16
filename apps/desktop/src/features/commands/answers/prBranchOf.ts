import type { InboxRecord } from '../../inbox/types';

type Params = {
  readonly record: InboxRecord;
};

export const prBranchOf = ({ record }: Params): string | null => {
  const payload = record.payload;
  if (payload.provider === 'github' && payload.kind === 'pr') {
    return payload.pr.headBranch;
  }
  if (payload.provider === 'gitlab' && payload.kind === 'mr') {
    return payload.mr.sourceBranch;
  }
  return payload.provider === 'bitbucket' ? payload.pullRequest.sourceBranch : null;
};
