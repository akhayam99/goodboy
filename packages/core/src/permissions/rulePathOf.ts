import { openedNameOf } from './openedNameOf';

type Params = {
  readonly path: string;
  readonly isWindows: boolean;
};

type RestParams = {
  readonly rest: string;
};

type PlaceParams = {
  readonly root: string;
  readonly rest: string;
};

const VERBATIM = '\\\\?\\';
const DRIVE_ROOT = /^[a-z]:[\\/]/i;
const POSIX_DRIVE = /^\/[a-z](?:\/|$)/i;

const STEPS: ReadonlySet<string> = new Set(['', '.', '..']);

const isPlainOnWindows = ({ rest }: RestParams): boolean =>
  !rest.includes('\\') &&
  rest
    .split('/')
    .every((segment) => STEPS.has(segment) || openedNameOf({ name: segment }) === segment);

const resolvedPathOf = ({ root, rest }: PlaceParams): string => {
  const segments = rest.split('/');
  const kept: string[] = [];
  for (const segment of segments) {
    if (segment === '..') {
      kept.pop();
      continue;
    }
    if (!STEPS.has(segment)) {
      kept.push(segment);
    }
  }
  const isFolder = kept.length > 0 && STEPS.has(segments.at(-1) ?? '');
  return `${root}${kept.join('/')}${isFolder ? '/' : ''}`;
};

export const rulePathOf = ({ path, isWindows }: Params): string | null => {
  if (!isWindows) {
    return path.startsWith('/') ? path : null;
  }
  if (path.startsWith('/')) {
    const rest = path.slice(1);
    const isPlain = !POSIX_DRIVE.test(path) || isPlainOnWindows({ rest });
    return isPlain && !rest.startsWith('/') ? resolvedPathOf({ root: '/', rest }) : null;
  }
  const plain = path.startsWith(VERBATIM) ? path.slice(VERBATIM.length) : path;
  if (!DRIVE_ROOT.test(plain)) {
    return null;
  }
  const rest = plain.slice(3).replaceAll('\\', '/');
  return isPlainOnWindows({ rest })
    ? resolvedPathOf({ root: `/${plain.charAt(0).toLowerCase()}/`, rest })
    : null;
};
