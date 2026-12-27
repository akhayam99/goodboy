import type { RunGraphRow } from '../../auto/graph/runGraphTypes';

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

export const laterAttemptsOf = ({ row, rows }: Params): ReadonlyArray<RunGraphRow> => {
  const seen = new Set<string>([row.key]);
  const attempts: Array<RunGraphRow> = [];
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
    for (const later of again) {
      seen.add(later.key);
    }
    attempts.push(...again);
    tried = again;
  }
  return attempts;
};
