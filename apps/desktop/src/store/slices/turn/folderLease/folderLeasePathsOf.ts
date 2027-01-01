import type { Project } from '@goodboy/types';
import { isPathInside } from '../../../../shared/utils/nativePath/isPathInside';
import { isSamePlace } from '../../../../shared/utils/nativePath/isSamePlace';

type Params = Readonly<{
  state: Readonly<{ projects: ReadonlyArray<Project> }>;
  path: string;
}>;

export const folderLeasePathsOf = ({ state, path }: Params): ReadonlyArray<string> => {
  const nested = state.projects
    .filter(
      ({ kind, rootPath }) =>
        kind === 'folder' &&
        !isSamePlace({ path: rootPath, other: path }) &&
        (isPathInside({ path, root: rootPath }) || isPathInside({ path: rootPath, root: path })),
    )
    .map(({ rootPath }) => rootPath);
  return Array.from(new Set([path, ...nested]));
};
