import { stemOf } from './stemOf';
import { STOP_WORDS } from './stopWords';
import { wordsOf } from './wordsOf';

type Params = {
  readonly text: string;
};

export type SpokenQuery = {
  readonly words: ReadonlyArray<string>;
  readonly joined: string;
};

export const spokenQueryOf = ({ text }: Params): SpokenQuery => {
  const words = wordsOf({ text })
    .filter((word) => !STOP_WORDS.has(word))
    .map((word) => stemOf({ word }));
  return { words, joined: words.join('') };
};
