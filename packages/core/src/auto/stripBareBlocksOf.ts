import { bareBlockRangesOf } from './bareBlockRangesOf';

type Params = {
  readonly text: string;
};

export const stripBareBlocksOf = ({ text }: Params): string => {
  const ranges = bareBlockRangesOf({ text });
  if (ranges.length === 0) {
    return text;
  }
  let out = '';
  let cursor = 0;
  for (const range of ranges) {
    out += text.slice(cursor, range.start);
    cursor = range.end;
  }
  return (out + text.slice(cursor)).replace(/\n{3,}/g, '\n\n').trim();
};
