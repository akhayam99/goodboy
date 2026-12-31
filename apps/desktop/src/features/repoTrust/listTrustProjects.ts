import { listProjectsForWorkspace, listWorkspaces } from '@goodboy/db';
import type { Project } from '@goodboy/types';
import { tauriDatabase } from '../../shared/lib/db';

export const listTrustProjects = async (): Promise<ReadonlyArray<Project>> => {
  const workspaces = await listWorkspaces({ db: tauriDatabase });
  const perWorkspace = await Promise.all(
    workspaces.map((workspace) =>
      listProjectsForWorkspace({ db: tauriDatabase, workspaceId: workspace.id }),
    ),
  );
  return perWorkspace.flat();
};
