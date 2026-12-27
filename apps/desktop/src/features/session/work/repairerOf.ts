import type { RunGraphRow } from '../../auto/graph/runGraphTypes';
import { rowConditionOf } from './rowConditionOf';

type Params = {
  readonly row: RunGraphRow;
  readonly rows: ReadonlyArray<RunGraphRow>;
};

type SameParams = {
  readonly first: RunGraphRow;
  readonly second: RunGraphRow;
};

type TaskParams = {
  readonly row: RunGraphRow;
};

const taskWordsOf = ({ row }: TaskParams): string => row.title.trim().toLowerCase();

const isSameTask = ({ first, second }: SameParams): boolean =>
  first.role === second.role &&
  taskWordsOf({ row: first }) !== first.noun.toLowerCase() &&
  taskWordsOf({ row: first }) === taskWordsOf({ row: second });

export const repairerOf = ({ row, rows }: Params): RunGraphRow | null => {
  const seen = new Set<string>([row.key]);
  let tried = [row];
  while (tried.length > 0) {
    const again = rows.filter(
      (later) =>
        !seen.has(later.key) &&
        tried.some(
          (earlier) =>
            earlier.replacedByKey === later.key ||
            (later.createdAt > earlier.createdAt && isSameTask({ first: earlier, second: later })),
        ),
    );
    const done = again.find((later) => rowConditionOf({ row: later }) === 'done');
    if (done !== undefined) {
      return done;
    }
    for (const later of again) {
      seen.add(later.key);
    }
    tried = again;
  }
  return null;
};
