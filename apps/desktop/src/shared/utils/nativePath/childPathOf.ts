import { isWindowsPath } from './isWindowsPath';
import { joinPath } from './joinPath';

type Params = {
  readonly folder: string;
  readonly relPath: string;
};

const TRAILING_SLASHES = /\/+$/;

export const childPathOf = ({ folder, relPath }: Params): string =>
  joinPath({
    base: isWindowsPath({ path: folder }) ? folder : folder.replace(TRAILING_SLASHES, ''),
    parts: [relPath],
  });
