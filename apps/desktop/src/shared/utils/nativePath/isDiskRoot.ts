import { isWindowsPath } from './isWindowsPath';
import { pathSegmentsOf } from './pathSegmentsOf';

type Params = {
  readonly path: string;
};

export const isDiskRoot = ({ path }: Params): boolean =>
  pathSegmentsOf({ path }).length <= (isWindowsPath({ path }) ? 1 : 0);
