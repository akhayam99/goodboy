import type { RunGraphRow } from '../../auto/graph/runGraphTypes';
import type { WorkAgent } from './workTypes';

type Params = {
  readonly rows: ReadonlyArray<RunGraphRow>;
  readonly repairedKeys: ReadonlySet<string>;
};

type RowParams = {
  readonly row: RunGraphRow;
};

const MAX_DEPTH = 32;

export const workAgentsOf = ({ rows, repairedKeys }: Params): ReadonlyArray<WorkAgent> => {
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const topKeyOf = ({ row }: RowParams): string => {
    let top = row;
    for (let hop = 0; hop < MAX_DEPTH; hop += 1) {
      const parent = top.parentKey === null ? undefined : byKey.get(top.parentKey);
      if (parent === undefined || parent.key === row.key) {
        break;
      }
      top = parent;
    }
    return top.key;
  };
  const helpersByTop = new Map<string, Array<WorkAgent>>();
  const tops: Array<RunGraphRow> = [];
  for (const row of rows) {
    const topKey = topKeyOf({ row });
    if (topKey === row.key) {
      tops.push(row);
      continue;
    }
    const helper = { row, isRepaired: repairedKeys.has(row.key), helpers: [] };
    helpersByTop.set(topKey, [...(helpersByTop.get(topKey) ?? []), helper]);
  }
  return tops.map((row) => ({
    row,
    isRepaired: repairedKeys.has(row.key),
    helpers: helpersByTop.get(row.key) ?? [],
  }));
};
