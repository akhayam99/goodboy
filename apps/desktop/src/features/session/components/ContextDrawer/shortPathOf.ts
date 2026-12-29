import { isWindowsPath } from '../../../../shared/utils/nativePath/isWindowsPath';

const LONG_PATH = 36;
const ELLIPSIS = '…';

type Params = {
  readonly value: string;
};

export const shortPathOf = ({ value }: Params): string => {
  if (value.length <= LONG_PATH || /\s/.test(value)) {
    return value;
  }
  const separator = isWindowsPath({ path: value }) ? '\\' : '/';
  const segments = value.split(separator === '/' ? '/' : /[\\/]/);
  if (segments.length < 4) {
    return value;
  }
  const head = segments[0] === '' ? `/${segments[1] ?? ''}` : (segments[0] ?? '');
  const tail = segments.slice(-2).join(separator);
  const twoTail = [head, ELLIPSIS, tail].join(separator);
  if (twoTail.length <= LONG_PATH) {
    return twoTail;
  }
  return [head, ELLIPSIS, segments.at(-1) ?? ''].join(separator);
};
