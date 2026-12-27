import type { Project, Workspace, WorkspaceId } from '@goodboy/types';

type Params = {
  readonly workspaces: ReadonlyArray<Workspace>;
  readonly projects: ReadonlyArray<Project>;
  readonly currentId: WorkspaceId | null;
};

type FolderParams = {
  readonly workspace: Workspace;
};

export const setupWorkspaceOf = ({ workspaces, projects, currentId }: Params): Workspace | null => {
  const hasFolder = ({ workspace }: FolderParams): boolean =>
    projects.some((project) => project.workspaceId === workspace.id);
  const current = workspaces.find((workspace) => workspace.id === currentId) ?? null;
  if (current !== null && hasFolder({ workspace: current })) {
    return current;
  }
  return (
    workspaces.find((workspace) => hasFolder({ workspace })) ?? current ?? workspaces[0] ?? null
  );
};
