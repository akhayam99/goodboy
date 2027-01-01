import type { Project } from '@goodboy/types';
import { isPathInside } from '../../shared/utils/nativePath/isPathInside';
import type { StorageFolder } from '../../store/slices/storage/types';
import { projectAtFolder } from '../terminal/projectAtFolder';
import { isUsedByProject } from './isUsedByProject';

type Params = {
  readonly folder: StorageFolder;
  readonly projects: ReadonlyArray<Project>;
};

export const usedByProjectLineOf = ({ folder, projects }: Params): string | null => {
  if (folder.origin === 'in-use' || !isUsedByProject({ folder })) {
    return null;
  }
  const [inside] = projects.filter(({ rootPath }) =>
    isPathInside({ path: rootPath, root: folder.path }),
  );
  const project = projectAtFolder({ projects, folder: folder.path }) ?? inside;
  return `${project?.name ?? 'A project'} uses this folder`;
};
