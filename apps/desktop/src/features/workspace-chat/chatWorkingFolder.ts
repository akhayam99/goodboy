import { isAbsolutePath, placeKeyOf } from '@goodboy/types/helpers';
import { isDiskRoot } from '../../shared/utils/nativePath/isDiskRoot';
import { isPathInside } from '../../shared/utils/nativePath/isPathInside';
import { trimTrailingSeparators } from '../../store/slices/terminal/terminalOwner';

export type ChatFolder = {
  readonly workingDir: string;
  readonly readRoots: ReadonlyArray<string>;
};

type Params = {
  readonly roots: ReadonlyArray<string>;
};

type PathParams = {
  readonly path: string;
};

const isUsable = ({ path }: PathParams): boolean =>
  isAbsolutePath({ path }) && !isDiskRoot({ path });

export const chatWorkingFolder = ({ roots }: Params): ChatFolder | null => {
  const usable = roots.map((path) => path.trim()).filter((path) => isUsable({ path }));
  const byPlace = new Map<string, string>();
  for (const path of usable) {
    const key = placeKeyOf({ path });
    byPlace.set(key, byPlace.get(key) ?? trimTrailingSeparators({ path }));
  }
  const [workingDir, ...others] = byPlace.values();
  if (workingDir === undefined) {
    return null;
  }
  return {
    workingDir,
    readRoots: others.filter((path) => !isPathInside({ path, root: workingDir })),
  };
};
