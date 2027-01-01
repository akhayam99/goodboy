const TAG_MAX_CHARS = 600;
const TRAIL_MAX = 3;
const SPACE_RE = /\s/;
const BLANK_LINE_RE = /^\n[ \t]*\n/;
const QUOTES: ReadonlyMap<string, string> = new Map([
  ['"', '"'],
  ['“', '”'],
  ['”', '”'],
  ['„', '“'],
  ['«', '»'],
]);

type TailParams = {
  readonly text: string;
  readonly from: number;
};

type Params = TailParams & {
  readonly isDouble: boolean;
};

const trailEndOf = ({ text, from }: TailParams): number => {
  let end = from;
  while (end < text.length && end - from < TRAIL_MAX && text.charAt(end) === '>') {
    end += 1;
  }
  return end;
};

const attributesEndOf = ({ text, from }: TailParams): number | null => {
  const limit = Math.min(text.length, from + TAG_MAX_CHARS);
  let closer: string | null = null;
  let firstInQuote: number | null = null;
  for (let at = from; at < limit; at += 1) {
    const char = text.charAt(at);
    if (char === '\n' && BLANK_LINE_RE.test(text.slice(at, limit))) {
      return firstInQuote;
    }
    if (closer !== null) {
      closer = char === closer ? null : closer;
      firstInQuote ??= char === '>' ? at : null;
      continue;
    }
    if (char === '>') {
      return at;
    }
    if (char === '<') {
      return firstInQuote;
    }
    closer = QUOTES.get(char) ?? null;
    firstInQuote = null;
  }
  return firstInQuote ?? (limit === text.length ? limit : null);
};

export const outcomeTagEndOf = ({ text, from, isDouble }: Params): number => {
  const plain = trailEndOf({ text, from });
  if (plain > from || !SPACE_RE.test(text.charAt(from))) {
    return plain;
  }
  const end = attributesEndOf({ text, from });
  if (end === null) {
    return from;
  }
  const isAttributed = isDouble || text.slice(from, end).includes('=');
  return isAttributed ? trailEndOf({ text, from: end }) : from;
};
