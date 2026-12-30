import { isWindows } from '../platform/isWindows';

type Params = {
  readonly word: string;
};

const POWERSHELL_PATTERN = /[[\]`]/;

export const cdCommand = ({ word }: Params): string =>
  isWindows() && POWERSHELL_PATTERN.test(word) ? `cd -LiteralPath ${word}` : `cd ${word}`;
