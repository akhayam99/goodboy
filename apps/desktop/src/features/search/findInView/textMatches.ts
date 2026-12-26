import { foldText } from './foldText';

const WORD_CHAR = /[\p{L}\p{N}]/u;
const NOT_PLAIN = /[^ -~\t]/;

export type TextMatch = {
  readonly start: number;
  readonly end: number;
};

type Params = {
  readonly text: string;
  readonly tokens: ReadonlyArray<string>;
};

export const textMatches = ({ text, tokens }: Params): ReadonlyArray<TextMatch> => {
  const isPlain = !NOT_PLAIN.test(text);
  const { folded, offsets } = isPlain
    ? { folded: text.toLowerCase(), offsets: null }
    : foldText({ text });
  const matches: TextMatch[] = [];
  for (const token of tokens) {
    for (let at = folded.indexOf(token); at !== -1; at = folded.indexOf(token, at + 1)) {
      const start = offsets === null ? at : (offsets[at] ?? 0);
      const isWordStart = start === 0 || !WORD_CHAR.test(text[start - 1] ?? '');
      if (!isWordStart) {
        continue;
      }
      const last = at + token.length;
      matches.push({ start, end: offsets === null ? last : (offsets[last] ?? text.length) });
    }
  }
  return tokens.length > 1 ? matches.sort((a, b) => a.start - b.start) : matches;
};
