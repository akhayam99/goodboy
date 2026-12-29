import { isPathInside } from './isPathInside';
import { pathSegmentsOf } from './pathSegmentsOf';

type Params = {
  readonly path: string;
  readonly root: string;
};

export const relativePathOf = ({ path, root }: Params): string | null =>
  isPathInside({ path, root })
    ? pathSegmentsOf({ path })
        .slice(pathSegmentsOf({ path: root }).length)
        .join('/')
    : null;
