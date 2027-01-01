import type { ProjectId, SessionId, WorkspaceId } from '@goodboy/types';
import type { StoryStore } from '../../store/storyHarness';

type CleanedParams = Readonly<{ step: string }>;

type Params = Readonly<{
  useAppStore: StoryStore;
  workspaceId: WorkspaceId;
  projectId: ProjectId;
  sessionIds: ReadonlyArray<SessionId>;
  onCleaned: (params: CleanedParams) => void;
}>;

const MUCH_LATER_MS = 400 * 24 * 60 * 60 * 1000;

export const cleanUpEverywhere = async ({
  useAppStore,
  workspaceId,
  projectId,
  sessionIds,
  onCleaned,
}: Params): Promise<void> => {
  const state = () => useAppStore.getState();
  const project = state().projects.find(({ id }) => id === projectId);
  if (project === undefined) {
    throw new Error('the project is not in the store');
  }
  await state().reconcileOrphanWorktrees();
  onCleaned({ step: 'the sweep of worktrees' });
  for (const sessionId of sessionIds) {
    const isRefused = await state()
      .detachProject({ sessionId, projectId, disposition: 'delete-files' })
      .then(
        () => false,
        () => true,
      );
    if (!isRefused) {
      throw new Error('a folder without a mount was taken out of a session');
    }
  }
  onCleaned({ step: 'Remove from session' });
  for (const sessionId of sessionIds) {
    await state().archiveTask(sessionId);
  }
  onCleaned({ step: 'archive' });
  await state().pruneFolderVersions({ nowMs: Date.now() + MUCH_LATER_MS });
  onCleaned({ step: 'the prune of saved versions' });
  await state().loadStorage({ isForced: true });
  await state().loadCleanup();
  await state().runCleanup({
    ids: [
      ...state().storageFolders.map(({ path }) => `worktree:${path}`),
      ...state().cleanupFiles.map(({ id }) => id),
    ],
    isBulk: true,
  });
  onCleaned({ step: 'Clean up' });
  await state().removeStorageFolders({
    paths: [project.rootPath, ...state().storageFolders.map(({ path }) => path)],
    mode: 'confirmed',
  });
  onCleaned({ step: 'Storage' });
  for (const sessionId of sessionIds) {
    await state().deleteTask(sessionId);
  }
  onCleaned({ step: 'delete of a session' });
  await state().forgetFolderVersions({ folder: project });
  onCleaned({ step: 'Forget' });
  await state().removeProject({ projectId });
  onCleaned({ step: 'removal of the project' });
  await state().disconnectWorkspace(workspaceId);
  onCleaned({ step: 'removal of the workspace' });
};
