import type { IndexEntry } from './indexEntry';
import { soundScoreOf } from './soundScoreOf';
import type { SpokenQuery } from './spokenQueryOf';
import { stemOf } from './stemOf';
import { wordScoreOf } from './wordScoreOf';
import { wordsOf } from './wordsOf';

type Params = {
  readonly query: SpokenQuery;
  readonly entry: IndexEntry;
};

type Field = {
  readonly words: ReadonlyArray<string>;
  readonly weight: number;
};

const SECONDARY_WEIGHT = 0.85;
const MIN_JOINED = 4;

type FieldParams = {
  readonly text: string;
  readonly weight: number;
};

const scoreFieldOf = ({ text, weight }: FieldParams): Field => ({
  words: wordsOf({ text }).map((word) => stemOf({ word })),
  weight,
});

export const entryScoreOf = ({ query, entry }: Params): number => {
  if (query.words.length === 0) {
    return 0;
  }
  const fields = [
    scoreFieldOf({ text: entry.label, weight: 1 }),
    ...entry.secondary.map((text) => scoreFieldOf({ text, weight: SECONDARY_WEIGHT })),
  ];
  const hasMore = query.words.length > 1;
  let sum = 0;
  for (const spoken of query.words) {
    let best = 0;
    for (const field of fields) {
      for (const target of field.words) {
        const spelled = wordScoreOf({ spoken, target });
        const score = spelled === 0 && hasMore ? soundScoreOf({ spoken, target }) : spelled;
        best = Math.max(best, score * field.weight);
      }
    }
    sum += best;
  }
  let score = sum / query.words.length;
  if (query.joined.length >= MIN_JOINED) {
    for (const field of fields) {
      const isSplit = query.words.length > 1 || field.words.length > 1;
      if (isSplit) {
        score = Math.max(
          score,
          wordScoreOf({ spoken: query.joined, target: field.words.join('') }) * field.weight,
        );
      }
    }
  }
  return score;
};
