import { useEffect } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { READ_FAILED } from '../../../../../store/slices/notifications/errorRecovery';
import type { MountRowView } from '../../../../../store/slices/project-mounts/mountRowModel';

type Params = {
  readonly sessionId: SessionId;
  readonly row: MountRowView | null;
};

export const useClosedBranch = ({ sessionId, row }: Params): string | null => {
  const isBranchGone = useAppStore(
    (state) => row !== null && state.mountBranchGone[row.mountId] !== undefined,
  );
  const checkMountBranchGone = useAppStore((state) => state.checkMountBranchGone);
  const reportError = useAppStore((state) => state.reportError);
  const mountId = row !== null && row.projectKind === 'repo' ? row.mountId : null;
  const revision = row?.revision ?? null;

  useEffect(() => {
    if (mountId === null) {
      return;
    }
    checkMountBranchGone({ sessionId, mountId }).catch((error: unknown) => {
      void reportError({
        recovery: READ_FAILED,
        title: "Couldn't check the branch",
        error,
        sessionId,
      });
    });
  }, [checkMountBranchGone, mountId, reportError, revision, sessionId]);

  if (row === null) {
    return null;
  }
  if (isBranchGone) {
    return 'Branch deleted';
  }
  return row.isOnDisk ? 'Closed, folder kept' : 'Folder removed';
};
