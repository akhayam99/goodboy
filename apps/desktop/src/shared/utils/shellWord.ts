import { isWindows } from '../platform/isWindows';
import { shellQuote } from './shellQuote';

type Params = {
  readonly text: string;
};

const PLAIN = /^[\w@%+=:,./-]+$/;
const PLAIN_IN_POWERSHELL = /^[\w./\\:][\w+=:./\\-]*$/;

export const shellWord = ({ text }: Params): string => {
  const clean = text.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  const plain = isWindows() ? PLAIN_IN_POWERSHELL : PLAIN;
  return plain.test(clean) ? clean : shellQuote({ value: clean });
};
