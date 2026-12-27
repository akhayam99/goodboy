import type { RunGraphRow } from '../../auto/graph/runGraphTypes';
import { isMovingRow } from './isMovingRow';
import { rowConditionOf } from './rowConditionOf';
import type { WorkAgent } from './workTypes';

type Params = {
  readonly rows: ReadonlyArray<RunGraphRow>;
  readonly attemptsByKey: ReadonlyMap<string, ReadonlyArray<RunGraphRow>>;
};

type RowParams = {
  readonly row: RunGraphRow;
};

type AgentParams = RowParams & {
  readonly helpers: ReadonlyArray<WorkAgent>;
};

const MAX_DEPTH = 32;

export const workAgentsOf = ({ rows, attemptsByKey }: Params): ReadonlyArray<WorkAgent> => {
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const agentOf = ({ row, helpers }: AgentParams): WorkAgent => {
    const attempts = attemptsByKey.get(row.key) ?? [];
    const done = attempts.find((later) => rowConditionOf({ row: later }) === 'done');
    return {
      row,
      isRepaired: done !== undefined,
      repairedByKey: done?.key ?? null,
      isBeingRedone: attempts.some((later) => isMovingRow({ row: later })),
      helpers,
    };
  };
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
    const helper = agentOf({ row, helpers: [] });
    helpersByTop.set(topKey, [...(helpersByTop.get(topKey) ?? []), helper]);
  }
  return tops.map((row) => agentOf({ row, helpers: helpersByTop.get(row.key) ?? [] }));
};
