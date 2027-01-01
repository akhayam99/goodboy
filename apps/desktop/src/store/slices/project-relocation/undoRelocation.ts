import { formatError } from '@goodboy/ui';
import { updateProjectIdentity } from '@goodboy/db';
import type { IsoDateTime } from '@goodboy/types';
import { projectRelocationUndo } from '../../../features/workspace/projectRelocation';
import { tauriDatabase } from '../../../shared/lib/db';
import type { GetFn, SetFn } from '../../slice-types';
import { projectById } from '../projects/projectIndex';
import { identityAt } from './identityAt';
import { refreshMovedFolder } from './refreshMovedFolder';

export const undoRelocation = (set: SetFn, get: GetFn) => {
  return async (): Promise<void> => {
    const completed = [...get().projectRelocationCompleted].reverse();
    if (completed.length === 0) {
      return;
    }
    set({ projectRelocationPhase: 'moving', projectRelocationError: null });
    try {
      for (const relocation of completed) {
        if (!relocation.isUndone) {
          await projectRelocationUndo({ relocationId: relocation.relocationId });
          set((state) => ({
            projects: state.projects.map((project) =>
              project.id === relocation.projectId
                ? { ...project, rootPath: relocation.fromRoot }
                : project,
            ),
            projectRelocationCompleted: state.projectRelocationCompleted.map((entry) =>
              entry.relocationId === relocation.relocationId ? { ...entry, isUndone: true } : entry,
            ),
          }));
        }
        const identity = await identityAt({
          kind: projectById(get().projects, relocation.projectId)?.kind,
          path: relocation.fromRoot,
        });
        const checkedAt = new Date().toISOString() as IsoDateTime;
        const rootCommit = identity.rootCommits[0] ?? null;
        await updateProjectIdentity({
          db: tauriDatabase,
          projectId: relocation.projectId,
          rootCommit,
          remoteUrl: identity.remoteUrl,
          checkedAt,
        });
        set((state) => ({
          projects: state.projects.map((project) =>
            project.id === relocation.projectId
              ? {
                  ...project,
                  rootPath: relocation.fromRoot,
                  ...(rootCommit === null ? {} : { rootCommit }),
                  ...(identity.remoteUrl === null ? {} : { remoteUrl: identity.remoteUrl }),
                  identityCheckedAt: checkedAt,
                  updatedAt: checkedAt,
                }
              : project,
          ),
          projectRelocationCompleted: state.projectRelocationCompleted.filter(
            (entry) => entry.relocationId !== relocation.relocationId,
          ),
        }));
      }
      set({
        projectRelocationCandidates: [],
        projectRelocationCompleted: [],
        projectRelocationPhase: 'idle',
      });
      await Promise.all(completed.map(({ projectId }) => refreshMovedFolder({ get, projectId })));
    } catch (error: unknown) {
      set({
        projectRelocationPhase: 'error',
        projectRelocationError: formatError(error),
      });
    }
  };
};
