import type { Project, WorkspaceId } from '@goodboy/types';
import { tildePath } from '../../shared/components/NewWorkspaceForm/tildePath';
import { primaryProjectRoot } from './primaryProjectRoot';
import { commonFolderOf } from '../../shared/utils/nativePath/commonFolderOf';
import { isSamePlace } from '../../shared/utils/nativePath/isSamePlace';

type Params = {
  readonly projects: ReadonlyArray<Project>;
  readonly workspaceId: WorkspaceId;
  readonly home: string | null;
};

export const workspaceFolderPath = ({ projects, workspaceId, home }: Params): string | null => {
  const owned = projects.filter(
    (project) => project.workspaceId === workspaceId && project.disconnectedAt === undefined,
  );
  if (owned.length === 0) {
    return null;
  }
  const parent = commonFolderOf({ paths: owned.map((project) => project.rootPath) });
  const isTooWide =
    parent === null || (home !== null && isSamePlace({ path: parent, other: home }));
  const path = isTooWide ? primaryProjectRoot({ projects: owned, workspaceId }) : parent;
  return path === null ? null : tildePath({ path, home });
};
