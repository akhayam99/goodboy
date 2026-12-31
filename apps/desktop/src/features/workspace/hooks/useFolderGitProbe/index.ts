import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly isIncludingLocalRepos: boolean;
};

type CheckParams = {
  readonly projectId: ProjectId;
};

export const useFolderGitProbe = ({ workspaceId, isIncludingLocalRepos }: Params): void => {
  const projectIds = useAppStore(
    useShallow((state) =>
      state.projects
        .filter(
          (project) =>
            project.workspaceId === workspaceId &&
            project.disconnectedAt == null &&
            (project.kind === 'folder' || isIncludingLocalRepos),
        )
        .map((project) => project.id),
    ),
  );
  const folderIds = useAppStore(
    useShallow((state) =>
      state.projects
        .filter((project) => project.workspaceId === workspaceId && project.kind === 'folder')
        .map((project) => project.id),
    ),
  );
  const runningTurns = useAppStore(
    (state) => Object.values(state.agentTurnState).filter((turn) => turn.kind === 'running').length,
  );
  const probeFolderGit = useAppStore((state) => state.probeFolderGit);
  const checkFolderPresence = useAppStore((state) => state.checkFolderPresence);
  const reportError = useAppStore((state) => state.reportError);

  useEffect(() => {
    if (projectIds.length === 0) {
      return;
    }
    const checkOne = async ({ projectId }: CheckParams): Promise<void> => {
      const presence = folderIds.includes(projectId)
        ? await checkFolderPresence({ projectId })
        : null;
      if (presence !== 'missing') {
        await probeFolderGit({ projectId });
      }
    };
    const probe = (): void => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      for (const projectId of projectIds) {
        void checkOne({ projectId }).catch((error: unknown) =>
          reportError({
            recovery: READ_FAILED,
            title: "Couldn't check a project folder",
            error,
            severity: 'warning',
            workspaceId,
            coalesceKey: `folder-git-probe:${projectId}`,
          }),
        );
      }
    };
    probe();
    window.addEventListener('focus', probe);
    document.addEventListener('visibilitychange', probe);
    return () => {
      window.removeEventListener('focus', probe);
      document.removeEventListener('visibilitychange', probe);
    };
  }, [
    checkFolderPresence,
    folderIds,
    probeFolderGit,
    projectIds,
    reportError,
    runningTurns,
    workspaceId,
  ]);
};
