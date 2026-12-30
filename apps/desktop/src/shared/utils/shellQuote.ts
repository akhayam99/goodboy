import { isWindows } from '../platform/isWindows';

type Params = {
  readonly value: string;
};

const POWERSHELL_QUOTE = /['\u2018-\u201B]/g;

export const shellQuote = ({ value }: Params): string =>
  isWindows()
    ? `'${value.replace(POWERSHELL_QUOTE, '$&$&')}'`
    : `'${value.replaceAll("'", "'\\''")}'`;
