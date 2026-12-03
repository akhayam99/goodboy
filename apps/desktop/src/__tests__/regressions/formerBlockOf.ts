type Params = {
  readonly source: string;
};

const MARKER = 'const FORMER_NAMES';
const CLOSE = '\n};';

export const formerBlockOf = ({ source }: Params): string => {
  const start = source.indexOf(MARKER);
  const open = source.indexOf('{', source.indexOf('=', start));
  const close = source.indexOf(CLOSE, open);
  if (start < 0 || open < 0 || close < 0) {
    throw new Error('names.ts no longer declares FORMER_NAMES as an object literal');
  }
  return source.slice(open + 1, close);
};
