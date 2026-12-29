import { isWindows } from '../../shared/platform/isWindows';

type Params = {
  readonly keys: string;
};

const CLEAR_LINE_IN_POWERSHELL = '\x1b[1;5F\x1b[1;5H';

export const clearLineOf = ({ keys }: Params): string =>
  isWindows() ? CLEAR_LINE_IN_POWERSHELL : keys;
