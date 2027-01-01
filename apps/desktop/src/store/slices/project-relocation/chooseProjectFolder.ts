import type { ProjectId } from '@goodboy/types';
import { pickFolder } from '../../../shared/lib/pickFolder';
import type { SliceDeps } from '../../slice-types';
import { projectById } from '../projects/projectIndex';
import { refreshMovedFolder } from './refreshMovedFolder';

type Params = {
  readonly projectId: ProjectId;
};

export const chooseProjectFolder = ({ set, get }: SliceDeps) => {
  return async ({ projectId }: Params): Promise<'moved' | 'cancelled'> => {
    const toRoot = await pickFolder();
    if (toRoot === null) {
      return 'cancelled';
    }
    const project = projectById(get().projects, projectId);
    if (project === undefined) {
      throw new Error('This folder is no longer in a workspace');
    }
    if (toRoot === project.rootPath) {
      await refreshMovedFolder({ get, projectId });
      return 'cancelled';
    }
    const before = get();
    if (before.projectRelocationPhase === 'moving') {
      throw new Error('Another folder is moving. Try again when it is done.');
    }
    set({
      projectRelocationWorkspaceId: project.workspaceId,
      projectRelocationCandidates: [
        {
          projectId,
          name: project.name,
          fromRoot: project.rootPath,
          toRoot,
          verdict: 'same_name_unconfirmed',
          identity: null,
          isSelected: true,
          status: 'ready',
        },
      ],
      projectRelocationCompleted: [],
      projectRelocationPhase: 'preview',
      projectRelocationError: null,
    });
    await get().relocateProjects();
    const failure = get().projectRelocationError;
    if (failure !== null) {
      set({
        projectRelocationWorkspaceId: before.projectRelocationWorkspaceId,
        projectRelocationCandidates: before.projectRelocationCandidates,
        projectRelocationCompleted: before.projectRelocationCompleted,
        projectRelocationPhase: before.projectRelocationPhase,
        projectRelocationError: before.projectRelocationError,
      });
      throw new Error(failure);
    }
    await refreshMovedFolder({ get, projectId });
    return 'moved';
  };
};
