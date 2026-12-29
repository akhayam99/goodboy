import { isWindows } from '../../shared/platform/isWindows';
import { cdCommand } from '../../shared/utils/cdCommand';
import { shellQuote } from '../../shared/utils/shellQuote';

type Params = {
  readonly path: string;
};

const CLEAR_LINE = '\x05\x15';

const CLEAR_LINE_IN_POWERSHELL = '\x1b[1;5F\x1b[1;5H';

export const changeDirectoryInput = ({ path }: Params): string =>
  `${isWindows() ? CLEAR_LINE_IN_POWERSHELL : CLEAR_LINE}${cdCommand({ word: shellQuote({ value: path }) })}\r`;
