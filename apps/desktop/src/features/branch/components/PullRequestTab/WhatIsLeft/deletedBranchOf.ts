import type { DeletedBranch, SessionId } from '@goodboy/types';

type Params = {
  readonly deleted: ReadonlyArray<DeletedBranch>;
  readonly sessionId: SessionId;
  readonly branch: string;
};

export const deletedBranchOf = ({ deleted, sessionId, branch }: Params): DeletedBranch | null => {
  const own = deleted.filter((entry) => entry.sessionId === sessionId && entry.branch === branch);
  const latest = [...own].sort((left, right) => right.deletedAt.localeCompare(left.deletedAt))[0];
  return own.find((entry) => entry.restoredAt === null) ?? latest ?? null;
};
