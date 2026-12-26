import type { DeletedBranch, SessionId } from '@goodboy/types';

type Params = {
  readonly deleted: ReadonlyArray<DeletedBranch>;
  readonly sessionId: SessionId;
  readonly branch: string;
};

export const deletedBranchOf = ({ deleted, sessionId, branch }: Params): DeletedBranch | null =>
  deleted.find(
    (entry) =>
      entry.sessionId === sessionId && entry.branch === branch && entry.restoredAt === null,
  ) ?? null;
