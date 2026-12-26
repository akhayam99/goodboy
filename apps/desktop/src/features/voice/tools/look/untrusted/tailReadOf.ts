import { cleanLinesOf } from './cleanLinesOf';
import { UNTRUSTED_CAPS } from './untrustedCaps';

type Params = {
  readonly text: string;
  readonly lineCount: number;
};

type Tail = {
  readonly text: string;
  readonly lineCount: number;
  readonly isTruncated: boolean;
};

export const tailReadOf = ({ text, lineCount }: Params): Tail => {
  const lines = cleanLinesOf({ text });
  const kept = lines.slice(-lineCount);
  const joined = kept.join('\n');
  const extra = JSON.stringify(joined).length - UNTRUSTED_CAPS.linesChars;
  const isCut = extra > 0;
  const final = isCut ? joined.slice(extra) : joined;
  return {
    text: final,
    lineCount: final === '' ? 0 : final.split('\n').length,
    isTruncated: kept.length < lines.length || isCut,
  };
};
