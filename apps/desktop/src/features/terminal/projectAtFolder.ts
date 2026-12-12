import type { Project } from '@goodboy/types';

type Params = {
  readonly projects: ReadonlyArray<Project>;
  readonly folder: string;
};

export const projectAtFolder = ({ projects, folder }: Params): Project | undefined => {
  for (const project of projects) {
    if (project.rootPath === folder) {
      return project;
    }
  }
  return undefined;
};
