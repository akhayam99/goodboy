import type { ProjectId } from '@goodboy/types';
import type { GetFn } from '../../slice-types';
import { prepareLinkedFolder } from '../file-versions/prepareLinkedFolder';
import { READ_FAILED } from '../notifications/errorRecovery';
import { projectById } from '../projects/projectIndex';

type Params = {
  readonly get: GetFn;
  readonly projectId: ProjectId;
};

export const refreshMovedFolder = async ({ get, projectId }: Params): Promise<void> => {
  const project = projectById(get().projects, projectId);
  if (project === undefined || project.kind !== 'folder') {
    return;
  }
  try {
    const presence = await get().checkFolderPresence({ projectId });
    if (presence !== 'present') {
      return;
    }
    await get().probeFolderGit({ projectId });
    prepareLinkedFolder({ get, project });
  } catch (error) {
    await get().reportError({
      recovery: READ_FAILED,
      title: `Couldn't read the folder of ${project.name}`,
      error,
      severity: 'warning',
      workspaceId: project.workspaceId,
    });
  }
};
