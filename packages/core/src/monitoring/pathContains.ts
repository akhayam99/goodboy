import { placeKeyOf } from '@goodboy/types/helpers';

type Params = {
  readonly root: string;
  readonly path: string;
};

export const pathContains = ({ root, path }: Params): boolean => {
  if (root === '') {
    return false;
  }
  const base = placeKeyOf({ path: root });
  const target = placeKeyOf({ path });
  return target === base || target.startsWith(base.endsWith('/') ? base : `${base}/`);
};
