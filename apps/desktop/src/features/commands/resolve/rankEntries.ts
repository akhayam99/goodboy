import { entryScoreOf } from './entryScoreOf';
import type { IndexEntry } from './indexEntry';
import type { SpokenQuery } from './spokenQueryOf';

type Params = {
  readonly query: SpokenQuery;
  readonly entries: ReadonlyArray<IndexEntry>;
};

export type Ranked = {
  readonly entry: IndexEntry;
  readonly score: number;
};

export const MIN_SCORE = 0.6;

export const rankEntries = ({ query, entries }: Params): ReadonlyArray<Ranked> =>
  entries
    .map((entry): Ranked => ({ entry, score: entryScoreOf({ query, entry }) }))
    .filter((ranked) => ranked.score >= MIN_SCORE)
    .sort((a, b) =>
      a.score === b.score ? b.entry.activityAt - a.entry.activityAt : b.score - a.score,
    );
