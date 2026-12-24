import { gitPathValue } from './gitPathValue';

type Params = {
  readonly line: string;
};

type RestParams = {
  readonly rest: string;
};

type QuoteParams = {
  readonly text: string;
  readonly from: number;
};

type HeaderPaths = {
  readonly oldPath: string;
  readonly newPath: string;
};

type HeaderSides = {
  readonly oldText: string;
  readonly newText: string;
};

const FILE_HEADER_PREFIX = 'diff --git a/';
const FILE_HEADER_SEPARATOR = ' b/';
const FILE_HEADER_WORDS = 'diff --git ';
const QUOTED_NEW_SEPARATOR = ' "b/';

const closingQuoteAt = ({ text, from }: QuoteParams): number => {
  for (let index = from + 1; index < text.length; index += 1) {
    if (text.charAt(index) === '\\') {
      index += 1;
      continue;
    }
    if (text.charAt(index) === '"') {
      return index;
    }
  }
  return -1;
};

const splitQuotedHeader = ({ rest }: RestParams): HeaderSides | null => {
  if (rest.startsWith('"')) {
    const close = closingQuoteAt({ text: rest, from: 0 });
    if (close < 0 || rest.charAt(close + 1) !== ' ') {
      return null;
    }
    return { oldText: rest.slice(0, close + 1), newText: rest.slice(close + 2) };
  }
  const split = rest.indexOf(QUOTED_NEW_SEPARATOR);
  if (split < 0) {
    return null;
  }
  return { oldText: rest.slice(0, split), newText: rest.slice(split + 1) };
};

const quotedHeaderPaths = ({ line }: Params): HeaderPaths | null => {
  const parts = splitQuotedHeader({ rest: line.slice(FILE_HEADER_WORDS.length) });
  if (parts === null) {
    return null;
  }
  const oldValue = gitPathValue({ text: parts.oldText });
  const newValue = gitPathValue({ text: parts.newText });
  if (!oldValue.startsWith('a/') || !newValue.startsWith('b/')) {
    return null;
  }
  return { oldPath: oldValue.slice(2), newPath: newValue.slice(2) };
};

const plainHeaderPaths = ({ line }: Params): HeaderPaths | null => {
  const separatorIndex = line.lastIndexOf(FILE_HEADER_SEPARATOR);
  if (!line.startsWith(FILE_HEADER_PREFIX) || separatorIndex <= FILE_HEADER_PREFIX.length) {
    return null;
  }
  return {
    oldPath: line.slice(FILE_HEADER_PREFIX.length, separatorIndex),
    newPath: line.slice(separatorIndex + FILE_HEADER_SEPARATOR.length),
  };
};

export const diffHeaderPaths = ({ line }: Params): HeaderPaths | null => {
  if (!line.startsWith(FILE_HEADER_WORDS)) {
    return null;
  }
  return line.includes('"') ? quotedHeaderPaths({ line }) : plainHeaderPaths({ line });
};
