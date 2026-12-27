import type { RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import { rowWordOf } from './rowWordOf';

type Params = {
  readonly rows: ReadonlyArray<RunGraphRow>;
};

export type FoldCount = Readonly<{
  text: string;
  className: string;
}>;

export const foldCountsOf = ({ rows }: Params): ReadonlyArray<FoldCount> => {
  const counts = new Map<string, { count: number; className: string }>();
  for (const row of rows) {
    const { text, className } = rowWordOf({ row });
    const word = text.toLowerCase();
    counts.set(word, { count: (counts.get(word)?.count ?? 0) + 1, className });
  }
  return [...counts.entries()]
    .sort(([, first], [, second]) => second.count - first.count)
    .map(([word, { count, className }]) => ({ text: `${count} ${word}`, className }));
};
