type Params = {
  readonly path: string;
};

const WINDOWS_ROOT = /^(?:[a-z]:[\\/]|\\\\)/i;

export const isAbsolutePath = ({ path }: Params): boolean =>
  path.startsWith('/') || WINDOWS_ROOT.test(path);
