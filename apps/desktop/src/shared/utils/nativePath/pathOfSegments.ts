import { isWindowsPath } from './isWindowsPath';

type Params = {
  readonly like: string;
  readonly segments: ReadonlyArray<string>;
};

const SHARE = /^(?:\\\\(?![?.]\\)|\\\\\?\\unc\\)/i;

export const pathOfSegments = ({ like, segments }: Params): string => {
  if (!isWindowsPath({ path: like })) {
    return `${like.startsWith('/') ? '/' : ''}${segments.join('/')}`;
  }
  return `${SHARE.test(like) ? '\\\\' : ''}${segments.join('\\')}`;
};
