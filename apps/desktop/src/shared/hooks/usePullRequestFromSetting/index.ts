import { useEffect } from 'react';
import { parsePullRequestFrom, type PullRequestFrom } from '@goodboy/core/auto';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { READ_FAILED } from '../../../store/slices/notifications/errorRecovery';

type Params = {
  readonly workspaceId: WorkspaceId;
};

const KEY = 'reach.pullRequest';

export const usePullRequestFromSetting = ({ workspaceId }: Params): PullRequestFrom => {
  const raw = useAppStore((state) => state.workspaceValues[workspaceId]?.[KEY] ?? null);
  const loadWorkspaceValue = useAppStore((state) => state.loadWorkspaceValue);
  const reportError = useAppStore((state) => state.reportError);

  useEffect(() => {
    loadWorkspaceValue({ workspaceId, key: KEY }).catch((failure: unknown) => {
      void reportError({
        recovery: READ_FAILED,
        title: "Couldn't read when the Lead opens pull requests",
        error: failure,
        workspaceId,
      });
    });
  }, [workspaceId, loadWorkspaceValue, reportError]);

  return parsePullRequestFrom({ raw });
};
