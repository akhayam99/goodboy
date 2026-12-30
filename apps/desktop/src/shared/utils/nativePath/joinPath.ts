import { isWindowsPath } from './isWindowsPath';

type Params = {
  readonly base: string;
  readonly parts: ReadonlyArray<string>;
};

const EDGE_SEPARATORS = /^[\\/]+|[\\/]+$/g;
const TRAILING_SEPARATORS = /[\\/]+$/;
const SEPARATORS = /[\\/]/g;

export const joinPath = ({ base, parts }: Params): string => {
  if (!isWindowsPath({ path: base })) {
    return [base, ...parts].join('/');
  }
  const separator = base.includes('\\') ? '\\' : '/';
  const tail = parts
    .map((part) => part.replace(EDGE_SEPARATORS, '').replace(SEPARATORS, separator))
    .filter((part) => part !== '')
    .join(separator);
  const head = base.replace(TRAILING_SEPARATORS, '');
  return tail === '' ? base : `${head}${separator}${tail}`;
};
