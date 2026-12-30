import type { WorkspaceId } from '@goodboy/types';
import { isPathInside } from '../../../shared/utils/nativePath/isPathInside';
import { useAppStore } from '../../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly paths: ReadonlyArray<string>;
};

export const projectsReadOf = ({ workspaceId, paths }: Params): ReadonlyArray<string> => {
  const projects = useAppStore
    .getState()
    .projects.filter(
      (project) => project.workspaceId === workspaceId && project.disconnectedAt === undefined,
    );
  return projects
    .filter(
      ({ rootPath }) =>
        projects.length === 1 || paths.some((path) => isPathInside({ path, root: rootPath })),
    )
    .map(({ name }) => name);
};
