import type { IndexEntry } from './indexEntry';
import { NOUN_KINDS } from './nounKinds';
import type { ObjectArgKind } from './objectArgKinds';
import { STOP_WORDS } from './stopWords';
import { wordsOf } from './wordsOf';

type Params = {
  readonly spoken: string;
  readonly kind: ObjectArgKind;
  readonly entries: ReadonlyArray<IndexEntry>;
};

type WordParams = {
  readonly word: string;
};

export type KindNounSplit = {
  readonly spoken: string;
  readonly isNounOnly: boolean;
};

export const withoutKindNounOf = ({ spoken, kind, entries }: Params): KindNounSplit => {
  const words = wordsOf({ text: spoken });
  const named = new Set(
    entries
      .flatMap((entry) => [entry.label, ...entry.secondary])
      .flatMap((text) => wordsOf({ text })),
  );
  const isKindNoun = ({ word }: WordParams): boolean =>
    NOUN_KINDS[word]?.includes(kind) === true && !named.has(word);
  const kept = words.filter((word) => !isKindNoun({ word }));
  if (kept.length === words.length) {
    return { spoken, isNounOnly: false };
  }
  const hasMeaning = kept.some((word) => !STOP_WORDS.has(word));
  return hasMeaning ? { spoken: kept.join(' '), isNounOnly: false } : { spoken, isNounOnly: true };
};
