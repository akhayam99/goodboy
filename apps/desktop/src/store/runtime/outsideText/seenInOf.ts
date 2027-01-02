import type { OutsideText } from './types';

type Params = {
  readonly text: string;
  readonly texts: ReadonlyArray<OutsideText>;
};

type WordsParams = {
  readonly text: string;
};

const WORD = /\p{L}{3,}/gu;
const MIN_WORDS = 2;
const SAME_SHARE = 0.7;

const contentWordsOf = ({ text }: WordsParams): ReadonlySet<string> =>
  new Set(text.toLowerCase().match(WORD) ?? []);

export const seenInOf = ({ text, texts }: Params): string | null => {
  const words = [...contentWordsOf({ text })];
  if (words.length < MIN_WORDS) {
    return null;
  }
  const source = texts.find((outside) => {
    const held = contentWordsOf({ text: outside.text });
    return words.filter((word) => held.has(word)).length >= words.length * SAME_SHARE;
  });
  return source?.source ?? null;
};
