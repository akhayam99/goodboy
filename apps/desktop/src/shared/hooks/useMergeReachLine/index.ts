import { useEffect } from 'react';
import { parseMergeReach } from '@goodboy/core/auto';
import type { WorkspaceId } from '@goodboy/types';
import { LEVEL_REACH } from '../../../features/auto/level/levelCopy';
import { useAppStore } from '../../../store';
import { READ_FAILED } from '../../../store/slices/notifications/errorRecovery';

type Params = {
  readonly workspaceId: WorkspaceId;
};

const KEY = 'reach.merging';

export const useMergeReachLine = ({ workspaceId }: Params): string => {
  const raw = useAppStore((state) => state.workspaceValues[workspaceId]?.[KEY] ?? null);
  const loadWorkspaceValue = useAppStore((state) => state.loadWorkspaceValue);
  const reportError = useAppStore((state) => state.reportError);

  useEffect(() => {
    loadWorkspaceValue({ workspaceId, key: KEY }).catch((failure: unknown) => {
      void reportError({
        recovery: READ_FAILED,
        title: "Couldn't read when runs merge",
        error: failure,
        workspaceId,
      });
    });
  }, [workspaceId, loadWorkspaceValue, reportError]);

  return LEVEL_REACH[parseMergeReach({ raw }).merging];
};
