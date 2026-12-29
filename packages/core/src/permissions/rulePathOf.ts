type Params = {
  readonly path: string;
};

type SegmentParams = {
  readonly segment: string;
};

type PlaceParams = {
  readonly root: string;
  readonly rest: string;
};

const VERBATIM = '\\\\?\\';
const DRIVE_ROOT = /^[a-z]:[\\/]/i;
const POSIX_DRIVE = /^\/[a-z](?:\/|$)/i;

const STEPS: ReadonlySet<string> = new Set(['', '.', '..']);

const isPlainOnWindows = ({ segment }: SegmentParams): boolean =>
  STEPS.has(segment) || !(segment.includes(':') || segment.endsWith('.') || segment.endsWith(' '));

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

export const rulePathOf = ({ path }: Params): string | null => {
  if (path.startsWith('/')) {
    const isShare = path.charAt(1) === '/';
    const isMixed = POSIX_DRIVE.test(path) && path.includes('\\');
    return isShare || isMixed ? null : resolvedPathOf({ root: '/', rest: path.slice(1) });
  }
  const plain = path.startsWith(VERBATIM) ? path.slice(VERBATIM.length) : path;
  if (!DRIVE_ROOT.test(plain)) {
    return null;
  }
  const rest = plain.slice(3).replaceAll('\\', '/');
  return rest.split('/').every((segment) => isPlainOnWindows({ segment }))
    ? resolvedPathOf({ root: `/${plain.charAt(0).toLowerCase()}/`, rest })
    : null;
};
