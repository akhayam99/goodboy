type Params = {
  readonly path: string;
};

const VERBATIM = '\\\\?\\';
const DRIVE_ROOT = /^[a-z]:[\\/]/i;

export const rulePathOf = ({ path }: Params): string | null => {
  if (path.startsWith('/')) {
    return path;
  }
  const plain = path.startsWith(VERBATIM) ? path.slice(VERBATIM.length) : path;
  if (!DRIVE_ROOT.test(plain)) {
    return null;
  }
  return `/${plain.charAt(0).toLowerCase()}/${plain.slice(3).replaceAll('\\', '/')}`;
};
