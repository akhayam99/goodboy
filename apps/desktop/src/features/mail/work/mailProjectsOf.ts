import { listProjectsForWorkspace } from '@goodboy/db';
import type { Project, WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = { readonly workspaceId: WorkspaceId };

export const mailProjectsOf = async ({ workspaceId }: Params): Promise<ReadonlyArray<Project>> => {
  const projects = await listProjectsForWorkspace({ db: tauriDatabase, workspaceId });
  return projects.filter((project) => project.disconnectedAt == null);
};
