import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { useEffect, useMemo } from 'react';
import type { DeletedBranch, WorkspaceId } from '@goodboy/types';
import { useAppStore, useWorkspaces } from '../../../../store';
import type { BranchScope } from '../../branches/branchScope';

type Params = {
  readonly scope: BranchScope;
};

type RecentlyDeleted = {
  readonly entries: ReadonlyArray<DeletedBranch>;
  readonly isLoaded: boolean;
};

const LIST_SEPARATOR = '|';

export const useRecentlyDeletedBranches = ({ scope }: Params): RecentlyDeleted => {
  const workspaces = useWorkspaces();
  const deletedBranches = useAppStore((state) => state.deletedBranches);
  const loadDeletedBranches = useAppStore((state) => state.loadDeletedBranches);
  const reportError = useAppStore((state) => state.reportError);
  const workspaceKey =
    scope.kind === 'workspace'
      ? scope.id
      : workspaces.map((workspace) => workspace.id).join(LIST_SEPARATOR);

  useEffect(() => {
    const ids = workspaceKey === '' ? [] : (workspaceKey.split(LIST_SEPARATOR) as WorkspaceId[]);
    for (const workspaceId of ids) {
      void loadDeletedBranches({ workspaceId }).catch((error: unknown) =>
        reportError({ recovery: READ_FAILED, title: "Couldn't read the deleted branches", error }),
      );
    }
  }, [workspaceKey, loadDeletedBranches, reportError]);

  return useMemo(() => {
    const ids = workspaceKey === '' ? [] : (workspaceKey.split(LIST_SEPARATOR) as WorkspaceId[]);
    const entries = ids
      .flatMap((workspaceId) => deletedBranches[workspaceId] ?? [])
      .filter((entry) => entry.restoredAt === null)
      .sort((left, right) => right.deletedAt.localeCompare(left.deletedAt));
    return {
      entries,
      isLoaded: ids.every((workspaceId) => deletedBranches[workspaceId] !== undefined),
    };
  }, [deletedBranches, workspaceKey]);
};
