import { isWindows } from '../platform/isWindows';
import { shellWord } from './shellWord';

type Params = {
  readonly path: string;
};

const POWERSHELL_PATTERN = /[[\]]/;

export const cdCommand = ({ path }: Params): string =>
  isWindows() && POWERSHELL_PATTERN.test(path)
    ? `cd -LiteralPath ${shellWord({ text: path })}`
    : `cd ${shellWord({ text: path })}`;
