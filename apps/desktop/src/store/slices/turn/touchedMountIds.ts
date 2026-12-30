import type { MountId, SessionProjectMount } from '@goodboy/types';
import { isAbsolutePath, placeKeyOf } from '@goodboy/types/helpers';

type TouchedParams = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly workingDir: string;
  readonly editedPaths: ReadonlyArray<string>;
};

type PathParams = {
  readonly path: string;
  readonly workingDir: string;
};

const normalizePath = ({ path, workingDir }: PathParams): string => {
  const slashed = path.replaceAll('\\', '/');
  const joined = isAbsolutePath({ path: slashed })
    ? slashed
    : `${workingDir.replaceAll('\\', '/')}/${slashed}`;
  const segments: Array<string> = [];
  for (const segment of joined.split('/')) {
    if (segment === '.' || (segment === '' && segments.length > 0)) {
      continue;
    }
    if (segment === '..') {
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  return segments.join('/');
};

const folderKeyOf = ({ path, workingDir }: PathParams): string =>
  placeKeyOf({ path: normalizePath({ path, workingDir }) });

type MountForPathParams = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly path: string;
};

const mountForPath = ({ mounts, path }: MountForPathParams): SessionProjectMount | null => {
  const containing = mounts
    .map((mount) => ({ mount, root: folderKeyOf({ path: mount.worktreePath, workingDir: '' }) }))
    .filter(({ root }) => path === root || path.startsWith(`${root}/`))
    .sort((a, b) => b.root.length - a.root.length);
  return containing[0]?.mount ?? null;
};

export const touchedMountIds = ({
  mounts,
  workingDir,
  editedPaths,
}: TouchedParams): ReadonlyArray<MountId> => {
  const touched = new Set<MountId>();
  for (const editedPath of editedPaths) {
    const mount = mountForPath({ mounts, path: folderKeyOf({ path: editedPath, workingDir }) });
    if (mount !== null) {
      touched.add(mount.mountId);
    }
  }
  return mounts.filter((mount) => touched.has(mount.mountId)).map((mount) => mount.mountId);
};
