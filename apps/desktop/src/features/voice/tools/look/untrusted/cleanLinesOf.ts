import { stripAnsi } from './stripAnsi';
import { UNTRUSTED_CAPS } from './untrustedCaps';

type Params = {
  readonly text: string;
};

export const cleanLinesOf = ({ text }: Params): ReadonlyArray<string> => {
  const lines = stripAnsi({ text })
    .split('\n')
    .map((line) => line.trimEnd().slice(0, UNTRUSTED_CAPS.lineChars));
  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
};
