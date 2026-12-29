import { cdCommand } from '../../shared/utils/cdCommand';
import { shellQuote } from '../../shared/utils/shellQuote';
import { clearLineOf } from './clearLineOf';

type Params = {
  readonly path: string;
};

const CLEAR_LINE = '\x05\x15';

export const changeDirectoryInput = ({ path }: Params): string =>
  `${clearLineOf({ keys: CLEAR_LINE })}${cdCommand({ word: shellQuote({ value: path }) })}\r`;
