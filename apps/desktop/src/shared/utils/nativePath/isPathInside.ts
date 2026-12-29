import { placeKeyOf } from '@goodboy/types/helpers';

type Params = {
  readonly path: string;
  readonly root: string;
};

export const isPathInside = ({ path, root }: Params): boolean => {
  if (root === '') {
    return false;
  }
  const base = placeKeyOf({ path: root });
  const target = placeKeyOf({ path });
  return target === base || target.startsWith(base.endsWith('/') ? base : `${base}/`);
};
