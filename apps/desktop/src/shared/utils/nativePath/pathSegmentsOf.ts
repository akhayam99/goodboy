import { isWindowsPath } from './isWindowsPath';

type Params = {
  readonly path: string;
};

const VERBATIM_UNC = /^\\\\\?\\unc\\/i;
const VERBATIM = /^\\\\\?\\/;

const withoutVerbatim = ({ path }: Params): string => {
  if (VERBATIM_UNC.test(path)) {
    return `\\\\${path.slice(8)}`;
  }
  return path.replace(VERBATIM, '');
};

export const pathSegmentsOf = ({ path }: Params): ReadonlyArray<string> => {
  const isWindows = isWindowsPath({ path });
  const plain = isWindows ? withoutVerbatim({ path }) : path;
  const separator = isWindows ? /[\\/]/ : '/';
  return plain.split(separator).filter((segment) => segment !== '' && segment !== '.');
};
