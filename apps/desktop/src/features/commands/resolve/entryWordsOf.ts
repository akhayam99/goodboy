import type { IndexEntry } from './indexEntry';
import { stemOf } from './stemOf';
import { STOP_WORDS } from './stopWords';
import { wordsOf } from './wordsOf';

type Params = {
  readonly entry: IndexEntry;
};

export const entryWordsOf = ({ entry }: Params): ReadonlyArray<string> => [
  ...new Set(
    [entry.label, ...entry.secondary]
      .flatMap((text) => wordsOf({ text }))
      .filter((word) => !STOP_WORDS.has(word))
      .map((word) => stemOf({ word })),
  ),
];
