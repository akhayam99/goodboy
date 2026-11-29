import type { CaptureLinks, CaptureToken } from './captureParseTypes';

type Params = {
  readonly tokens: ReadonlyArray<CaptureToken>;
};

type Split = {
  readonly links: CaptureLinks;
  readonly rest: ReadonlyArray<CaptureToken>;
};

type WordParams = {
  readonly text: string;
};

const LETTER = /^\p{L}/u;
const TRAILING_MARKS: ReadonlySet<string> = new Set([',', ';', ':', '!', '?', '.']);

const linkWordOf = ({ text }: WordParams): string => {
  let end = text.length;
  while (end > 1 && TRAILING_MARKS.has(text.charAt(end - 1))) {
    end -= 1;
  }
  return text.slice(1, end);
};

export const splitLinks = ({ tokens }: Params): Split => {
  let meeting: string | null = null;
  let repo: string | null = null;
  const rest: CaptureToken[] = [];
  for (const token of tokens) {
    const marker = token.text.charAt(0);
    const word = linkWordOf({ text: token.text });
    const isWord = LETTER.test(word);
    if (marker === '@' && meeting === null && isWord) {
      meeting = word;
      continue;
    }
    if (marker === '#' && repo === null && isWord) {
      repo = word;
      continue;
    }
    rest.push(token);
  }
  return { links: { meeting, repo }, rest };
};
