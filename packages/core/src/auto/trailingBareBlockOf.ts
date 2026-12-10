import { bareBlockRangesOf } from './bareBlockRangesOf';

type Params = {
  readonly text: string;
};

export const trailingBareBlockOf = ({ text }: Params): string | null => {
  const last = bareBlockRangesOf({ text }).at(-1);
  if (last === undefined || !last.isComplete || text.slice(last.end).trim() !== '') {
    return null;
  }
  const open = text.indexOf('{', last.start);
  const close = text.lastIndexOf('}', last.end);
  return open < 0 || close < open ? null : text.slice(open, close + 1);
};
