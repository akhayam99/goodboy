import type { DeletedBranch, ProjectId, SessionId } from '@goodboy/types';

type Params = {
  readonly deleted: ReadonlyArray<DeletedBranch>;
  readonly sessionId: SessionId;
  readonly projectId: ProjectId;
  readonly branch: string;
};

export const deletedBranchOf = ({
  deleted,
  sessionId,
  projectId,
  branch,
}: Params): DeletedBranch | null => {
  const own = deleted.filter(
    (entry) =>
      entry.sessionId === sessionId && entry.projectId === projectId && entry.branch === branch,
  );
  const latest = [...own].sort((left, right) => right.deletedAt.localeCompare(left.deletedAt))[0];
  return own.find((entry) => entry.restoredAt === null) ?? latest ?? null;
};
