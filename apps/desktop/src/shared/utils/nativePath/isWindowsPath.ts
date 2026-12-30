type Params = {
  readonly path: string;
};

const WINDOWS_ROOT = /^(?:[a-z]:[\\/]|\\\\|\/\/\?\/)/i;

export const isWindowsPath = ({ path }: Params): boolean => WINDOWS_ROOT.test(path);
