import { entryWordsOf } from './entryWordsOf';
import type { IndexEntry } from './indexEntry';
import type { Ranked } from './rankEntries';
import { soundScoreOf } from './soundScoreOf';
import type { SpokenQuery } from './spokenQueryOf';
import { wordScoreOf } from './wordScoreOf';

type Params = {
  readonly query: SpokenQuery;
  readonly entries: ReadonlyArray<IndexEntry>;
};

type Row = {
  readonly entry: IndexEntry;
  readonly hits: ReadonlyArray<number>;
};

const MIN_LETTERS = 4;
const MIN_HIT = 0.58;
const MAX_SHARING = 3;
const KEPT_SHARE = 0.6;
const MAX_NEAR = 3;

export const nearEntriesOf = ({ query, entries }: Params): ReadonlyArray<Ranked> => {
  const spoken = query.words.filter((word) => word.length >= MIN_LETTERS);
  const rows = entries.map((entry): Row => {
    const targets = entryWordsOf({ entry });
    return {
      entry,
      hits: spoken.map((word) => {
        const best = Math.max(
          0,
          ...targets.map((target) =>
            Math.max(wordScoreOf({ spoken: word, target }), soundScoreOf({ spoken: word, target })),
          ),
        );
        return best >= MIN_HIT ? best : 0;
      }),
    };
  });
  const sharing = spoken.map((_, index) => rows.filter((row) => (row.hits[index] ?? 0) > 0).length);
  const ranked = rows
    .map(({ entry, hits }): Ranked => ({
      entry,
      score: hits.reduce((sum, hit, index) => {
        const shared = sharing[index] ?? 0;
        return shared === 0 || shared > MAX_SHARING ? sum : sum + hit / shared;
      }, 0),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) =>
      a.score === b.score ? b.entry.activityAt - a.entry.activityAt : b.score - a.score,
    );
  const best = ranked[0]?.score ?? 0;
  return ranked.filter(({ score }) => score >= best * KEPT_SHARE).slice(0, MAX_NEAR);
};
