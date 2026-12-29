type Params = {
  readonly text: string;
  readonly from: number;
};

type AtParams = Params & {
  readonly at: number;
};

const LOOK_AHEAD = 96;
const QUOTED_LIMIT = 1024;
const SEPARATORS = '/\\';
const HARD_ENDS = '\n\r\t"`<>|';
const QUOTES = '"\'`';
const NEW_START = ' :=~([{,;"\'`';
const SENTENCE_ENDS = ':;!?';
const WORD = /[\p{L}\p{N}]/u;

const goesOnAfter = ({ text, from }: Params): boolean => {
  const last = Math.min(text.length, from + LOOK_AHEAD);
  for (let at = from + 1; at < last; at += 1) {
    const char = text.charAt(at);
    if (SEPARATORS.includes(char)) {
      return !NEW_START.includes(text.charAt(at - 1));
    }
    if (HARD_ENDS.includes(char) || char === ':') {
      return false;
    }
  }
  return false;
};

const isEndAt = ({ text, from, at }: AtParams): boolean => {
  const char = text.charAt(at);
  if (HARD_ENDS.includes(char)) {
    return true;
  }
  if (char === "'") {
    return !WORD.test(text.charAt(at + 1));
  }
  if (char !== ' ' && char !== ')') {
    return false;
  }
  const before = at > from ? text.charAt(at - 1) : '';
  return (before !== '' && SENTENCE_ENDS.includes(before)) || !goesOnAfter({ text, from: at });
};

const quotedEndOf = ({ text, from, at: start }: AtParams): number | null => {
  const quote = text.charAt(start - 1);
  if (quote === '' || !QUOTES.includes(quote)) {
    return null;
  }
  const last = Math.min(text.length, from + QUOTED_LIMIT);
  for (let at = from; at < last; at += 1) {
    const char = text.charAt(at);
    if (char === '\n' || char === '\r') {
      return null;
    }
    if (char === quote && !WORD.test(text.charAt(at + 1))) {
      return at;
    }
  }
  return null;
};

type EndParams = Params & {
  readonly start: number;
};

export type PathEnd = {
  readonly end: number;
  readonly isQuoted: boolean;
};

export const pathEndOf = ({ text, start, from }: EndParams): PathEnd => {
  const quoted = quotedEndOf({ text, from, at: start });
  if (quoted !== null) {
    return { end: quoted, isQuoted: true };
  }
  let end = from;
  while (end < text.length && !isEndAt({ text, from, at: end })) {
    end += 1;
  }
  return { end, isQuoted: false };
};
