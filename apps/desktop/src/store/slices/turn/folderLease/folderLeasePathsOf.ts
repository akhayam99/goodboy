import type { Project } from '@goodboy/types';

type Params = Readonly<{
  state: Readonly<{ projects: ReadonlyArray<Project> }>;
  path: string;
}>;

export const folderLeasePathsOf = ({ state, path }: Params): ReadonlyArray<string> => {
  throw new Error('not built yet', { cause: { path, projectCount: state.projects.length } });
};
