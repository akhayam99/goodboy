import { STOP_WORDS } from '../commands/resolve/stopWords';

type Params = {
  readonly titles: ReadonlyArray<string>;
};

const MIN_LETTERS = 4;
const SPLIT = /[^\p{L}\p{N}-]+/u;
const HAS_DIGIT = /\p{N}/u;

export const titleWordsOf = ({ titles }: Params): ReadonlyArray<string> => {
  const words = new Map<string, string>();
  for (const word of titles.flatMap((title) => title.split(SPLIT))) {
    const key = word.toLowerCase();
    const isName = word.length >= MIN_LETTERS && !HAS_DIGIT.test(word) && !STOP_WORDS.has(key);
    if (isName && !words.has(key)) {
      words.set(key, word);
    }
  }
  return [...words.values()];
};
