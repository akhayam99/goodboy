import { isDiskRoot } from './isDiskRoot';
import { pathOfSegments } from './pathOfSegments';
import { pathSegmentsOf } from './pathSegmentsOf';
import { isWindowsPath } from './isWindowsPath';

type Params = {
  readonly path: string;
};

export const parentFolderOf = ({ path }: Params): string | null => {
  const segments = pathSegmentsOf({ path }).slice(0, -1);
  const isTopFolder = segments.length <= (isWindowsPath({ path }) ? 1 : 0);
  return isDiskRoot({ path }) || isTopFolder ? null : pathOfSegments({ like: path, segments });
};
