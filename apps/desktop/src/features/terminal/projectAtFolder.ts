import type { Project } from '@goodboy/types';
import { isSamePlace } from '../../shared/utils/nativePath/isSamePlace';

type Params = {
  readonly projects: ReadonlyArray<Project>;
  readonly folder: string;
};

export const projectAtFolder = ({ projects, folder }: Params): Project | undefined => {
  for (const project of projects) {
    if (isSamePlace({ path: project.rootPath, other: folder })) {
      return project;
    }
  }
  return undefined;
};
